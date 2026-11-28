import { asc, desc, eq, ilike, or, type Column, type SQL } from 'drizzle-orm'
import type { PgTable } from 'drizzle-orm/pg-core'
import { db } from './db/config'
import { parse } from 'valibot'


interface CrudConfig<TBody extends Record<string, any>, TRecord> {
  /** Tabella Drizzle (es. sheets, todos) */
  table: PgTable
  /** Schema valibot per validare il body in ingresso */
  schema: any
  /** Campi del body da serializzare come JSON string nel database */
  jsonFields?: (keyof TBody)[]
  /** Campo unique da usare per findOne/update/delete (default: 'id') */
  uniqueField?: keyof TRecord
  /** Mapping campo body -> campo database */
  fieldMapping?: Partial<Record<keyof TBody, keyof TRecord>>
  /** Dati di test per popolare il database in development */
  testData?: TBody[]
  /** Ordinamento custom per readAll (default: { createdAt: 'desc' }) */
  orderBy?: Record<string, 'asc' | 'desc'>
  /** Nomi di campo su cui abilitare la ricerca testuale nel readAll */
  searchFields?: (keyof TRecord)[]
}

/*
ESEMPIO UTILIZZO

const usersCrud = new CrudGenerator({
  table: users,
  schema: userSchema,
  uniqueField: 'id',
  fieldMapping: { fullName: 'full_name' },
  jsonFields: ['metadata'],
  testData: [ ... ]
})

export default defineNitroPlugin((nitroApp) => {
  nitroApp.router.add('/api/users',     event => usersCrud.readAll(event))
  nitroApp.router.add('/api/users/:id', event => usersCrud.readOne(event))
  nitroApp.router.add('/api/users',     event => usersCrud.create(event), 'post')
  nitroApp.router.add('/api/users/:id', event => usersCrud.update(event), 'put')
  nitroApp.router.add('/api/users/:id', event => usersCrud.delete(event), 'delete')
})
*/

export class CrudGenerator<TBody extends Record<string, any>, TRecord> {
  private config: CrudConfig<TBody, TRecord>

  constructor(config: CrudConfig<TBody, TRecord>) {
    this.config = config
  }

  // =========================================================================
  // CREATE
  // =========================================================================
  async create(event: any): Promise<TRecord> {
    try {
      const body = await readBody(event)
      const validated = this.validate(body)
      const data = this.mapToDbRecord(validated)

      const [newRecord] = await db
        .insert(this.config.table)
        .values(data)
        .returning()

      return newRecord as TRecord
    } catch (e) {
      throw this.handleError(e, `Errore durante la creazione del record in ${this.tableName()}`)
    }
  }

  // =========================================================================
  // READ ALL
  // =========================================================================
  async readAll(event: any): Promise<TBody[]> {
    try {
      const query = getQuery(event)

      const orderByConfig = this.config.orderBy || { createdAt: 'desc' }
      const orderByClauses = Object.entries(orderByConfig).map(([field, direction]) => {
        const column = this.getColumn(field)
        return direction === 'asc' ? asc(column) : desc(column)
      })

      let whereClause: SQL | undefined

      // Ricerca testuale opzionale (?q=termine)
      const search = query.q as string | undefined
      if (search && this.config.searchFields?.length) {
        const conditions = this.config.searchFields.map((field) =>
          ilike(this.getColumn(field as string), `%${search}%`)
        )
        whereClause = or(...conditions)
      }

      const records = await db
        .select()
        .from(this.config.table)
        .$dynamic()
        .where(whereClause)
        .orderBy(...orderByClauses)

      return records.map((record) => this.mapToBody(record as TRecord))
    } catch (e) {
      throw this.handleError(e, `Errore durante il recupero dei record da ${this.tableName()}`)
    }
  }

  // =========================================================================
  // READ ONE
  // =========================================================================
  async readOne(event: any): Promise<TBody> {
    try {
      const id = this.requireId(event)
      const whereClause = this.buildWhereClause(id)

      const [record] = await db
        .select()
        .from(this.config.table)
        .where(whereClause)
        .limit(1)

      if (!record) {
        throw createError({
          statusCode: 404,
          statusMessage: `Record con ID ${id} non trovato`
        })
      }

      return this.mapToBody(record as TRecord)
    } catch (e) {
      throw this.handleError(e, `Errore durante il recupero del record da ${this.tableName()}`)
    }
  }

  // =========================================================================
  // UPDATE
  // =========================================================================
  async update(event: any): Promise<TRecord> {
    try {
      const id = this.requireId(event)
      const body = await readBody(event)

      const validated = this.validate(body)
      const data = this.mapToDbRecord(validated)
      const whereClause = this.buildWhereClause(id)

      const [updatedRecord] = await db
        .update(this.config.table)
        .set(data)
        .where(whereClause)
        .returning()

      if (!updatedRecord) {
        throw createError({
          statusCode: 404,
          statusMessage: `Record con ID ${id} non trovato`
        })
      }

      return updatedRecord as TRecord
    } catch (e) {
      throw this.handleError(e, `Errore durante l'aggiornamento del record in ${this.tableName()}`)
    }
  }

  // =========================================================================
  // DELETE
  // =========================================================================
  async delete(event: any): Promise<{ success: boolean; message: string }> {
    try {
      const id = this.requireId(event)
      const whereClause = this.buildWhereClause(id)

      const deleted = await db
        .delete(this.config.table)
        .where(whereClause)
        .returning()

      if (deleted.length === 0) {
        throw createError({
          statusCode: 404,
          statusMessage: `Record con ID ${id} non trovato`
        })
      }

      return { success: true, message: `Record con ID ${id} eliminato` }
    } catch (e) {
      throw this.handleError(e, `Errore durante l'eliminazione del record da ${this.tableName()}`)
    }
  }

  // =========================================================================
  // TEST DATA
  // =========================================================================

  /**
   * Popola il database con i dati di test, solo in development.
   * Cancella tutti i record esistenti prima di inserire i testData.
   */
  async createTests(): Promise<void> {
    if (process.env.NODE_ENV !== 'development') {
      return
    }

    if (!this.config.testData || this.config.testData.length === 0) {
      return
    }

    await db.delete(this.config.table)

    for (const item of this.config.testData) {
      const data = this.mapToDbRecord(item)
      await db.insert(this.config.table).values(data)
    }
  }

  // =========================================================================
  // PRIVATE HELPERS
  // =========================================================================

  /**
   * Valida il body con lo schema valibot configurato.
   * @param body - Body grezzo della richiesta
   * @returns Body validato e tipizzato TBody
   */
  private validate(body: unknown): TBody {
    return parse(this.config.schema, body) as TBody
  }

  /**
   * Estrae l'ID dalla URL, lanciando un errore 400 se mancante.
   * @param event - Evento H3
   * @returns ID come stringa
   */
  private requireId(event: any): string {
    const id = getRouterParam(event, 'id')
    if (!id) {
      throw createError({
        statusCode: 400,
        statusMessage: "ID mancante nell'URL"
      })
    }
    return id
  }

  /**
   * Gestione errori centralizzata e uniforme per tutti i metodi.
   * - Se è già un errore H3 (createError), lo rilascia così com'è.
   * - Se è una violazione di vincolo unique PostgreSQL (23505), la converte in 409.
   * - Se è un errore di validazione valibot, lo converte in 400.
   * - Altrimenti lo incapsula in un errore 500 con il messaggio di contesto.
   * @param e - Errore catturato
   * @param contextMessage - Messaggio per l'errore 500 generico
   * @returns Errore H3 pronto da rilanciare
   */
  private handleError(e: unknown, contextMessage: string): any {
    // Errori H3 già formattati (createError): rilanciali invariati
    if (e && typeof e === 'object' && 'statusCode' in e) {
      return e
    }

    // Violazione di vincolo unique PostgreSQL
    if (e && typeof e === 'object' && (e as any).code === '23505') {
      return createError({
        statusCode: 409,
        statusMessage: `Un record con questo valore esiste già in ${this.tableName()}`
      })
    }

    // Errori di validazione valibot: rilascia con statusCode 400
    if (e && typeof e === 'object' && (e as any).name === 'ValiError') {
      return createError({
        statusCode: 400,
        statusMessage: (e as any).message
      })
    }

    // Fallback: errore generico 500
    return createError({
      statusCode: 500,
      statusMessage: contextMessage,
      cause: e
    })
  }

  /**
   * Mappa un oggetto body (TBody) in un record per il database (TRecord).
   * Applica fieldMapping se configurato e serializza i campi JSON.
   * @param body - Oggetto validato dallo schema
   * @returns Record pronto per Drizzle insert/update
   */
  private mapToDbRecord(body: TBody): Record<string, any> {
    const record: any = {}

    for (const [bodyKey, value] of Object.entries(body)) {
      // Applica fieldMapping se esiste, altrimenti usa il nome originale
      const dbKey = this.config.fieldMapping?.[bodyKey as keyof TBody] || bodyKey

      // Serializza come JSON se il campo è nella lista jsonFields
      if (this.config.jsonFields?.includes(bodyKey as keyof TBody)) {
        record[dbKey as string] = JSON.stringify(value)
      } else {
        record[dbKey as string] = value
      }
    }

    return record
  }

  /**
   * Mappa un record dal database (TRecord) in un oggetto body (TBody).
   * Applica reverse fieldMapping e deserializza i campi JSON.
   * Salta i campi interni del database (id, createdAt, updatedAt).
   * @param record - Record dal database Drizzle
   * @returns Oggetto body pronto per la risposta API
   */
  private mapToBody(record: TRecord): TBody {
    const body: any = {}
    const recordObj = record as any

    for (const [key, value] of Object.entries(recordObj)) {
      // Salta campi interni del database
      if (['id', 'createdAt', 'updatedAt'].includes(key)) {
        continue
      }

      // Trova il campo body corrispondente (reverse mapping)
      const bodyKey = this.findBodyKey(key as keyof TRecord) || key

      // Deserializza JSON se il campo body corrispondente è in jsonFields
      if (this.config.jsonFields?.includes(bodyKey as keyof TBody) && typeof value === 'string') {
        try {
          body[bodyKey] = JSON.parse(value)
        } catch {
          body[bodyKey] = value
        }
      } else {
        body[bodyKey] = value
      }
    }

    return body as TBody
  }

  /**
   * Trova il campo body (TBody) corrispondente a un campo database (TRecord).
   * Usa fieldMapping inverso. Se non trova mapping, ritorna undefined.
   * @param dbKey - Chiave del campo nel database
   * @returns Chiave del campo nel body o undefined
   */
  private findBodyKey(dbKey: keyof TRecord): keyof TBody | undefined {
    if (!this.config.fieldMapping) return undefined

    for (const [bodyKey, mappedDbKey] of Object.entries(this.config.fieldMapping)) {
      if (mappedDbKey === dbKey) {
        return bodyKey as keyof TBody
      }
    }

    return undefined
  }

  /**
   * Costruisce la clausola WHERE per le query Drizzle.
   * Usa uniqueField se configurato, altrimenti 'id'.
   * Converte a Number se possibile, altrimenti mantiene come string.
   * @param id - ID dalla URL (string)
   * @returns Condizione SQL per eq()
   */
  private buildWhereClause(id: string): SQL {
    const uniqueField = (this.config.uniqueField as string) || 'id'
    const column = this.getColumn(uniqueField)
    return eq(column, isNaN(Number(id)) ? id : Number(id))
  }

  /**
   * Recupera la colonna Drizzle corrispondente a un campo della tabella.
   * @param field - Nome del campo (chiave JS della colonna)
   * @returns Colonna Drizzle
   */
  private getColumn(field: string): Column {
    const column = (this.config.table as any)[field]
    if (!column) {
      throw createError({
        statusCode: 500,
        statusMessage: `Campo '${field}' non trovato nella tabella`
      })
    }
    return column as Column
  }

  /**
   * Nome della tabella per i messaggi di errore.
   * @returns Nome tabella Drizzle
   */
  private tableName(): string {
    return (this.config.table as any)[Symbol.for('drizzle:Name')] || 'sconosciuta'
  }
}
