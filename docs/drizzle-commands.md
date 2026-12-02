# Guida ai Comandi Drizzle

Questa guida spiega come lavorare con Drizzle ORM + Drizzle Kit nel progetto nuxt-vue-demo.

## Struttura

- **Modelli TypeScript**: `server/db/todo-models.ts`, `server/db/sheet-models.ts` (tabelle Drizzle + schemi Valibot generati)
- **Client DB**: `server/db/config.ts` (`db` con `drizzle-orm/node-postgres`)
- **Config Drizzle Kit**: `drizzle.config.ts`
- **Migrazioni SQL**: `drizzle/` (generate da `drizzle-kit generate`)

## Setup Iniziale

### 1. Creare un nuovo database

Il database PostgreSQL è già configurato in `docker-compose.yaml`. Per crearne uno nuovo:

1. Modifica `docker-compose.yaml` e cambia `POSTGRES_DB` e `DATABASE_URL`.
2. Ricrea i container:
   ```bash
   docker compose down
   docker compose up -d
   ```
3. Applica le migrazioni:
   ```bash
   docker compose exec nuxt-vue-app npm run db:migrate
   ```

### 2. Prima configurazione (se parti da zero)

```bash
# Genera le migrazioni SQL dallo schema TypeScript
npm run db:generate

# Applica le migrazioni al database
npm run db:migrate
```

Oppure, per sviluppo rapido senza file di migrazione:

```bash
npm run db:push
```

## Comandi CRUD

Import sempre il client e le tabelle:

```typescript
import { eq, desc } from 'drizzle-orm'
import { db } from '~~/server/db/config'
import { sheets } from '~~/server/db/sheet-models'
```

### Creare un nuovo record

```typescript
const [newDoc] = await db
  .insert(sheets)
  .values({
    docId: "mio-id-unico",
    title: "Titolo documento",
    sections: JSON.stringify([...]), // JSON della struttura
    // updatedAt viene valorizzato automaticamente da $defaultFn/$onUpdate
  })
  .returning()
```

### Leggere tutti i record

```typescript
const allDocs = await db
  .select()
  .from(sheets)
  .orderBy(desc(sheets.createdAt))
```

### Leggere un record specifico

```typescript
// Per ID numerico
const [doc] = await db
  .select()
  .from(sheets)
  .where(eq(sheets.id, 1))
  .limit(1)

// Per campo unico (docId)
const [doc] = await db
  .select()
  .from(sheets)
  .where(eq(sheets.docId, "qwer-asdf-zxcv"))
  .limit(1)
```

### Aggiornare un record

```typescript
const [updatedDoc] = await db
  .update(sheets)
  .set({
    title: "Nuovo titolo",
    sections: JSON.stringify([...])
  })
  .where(eq(sheets.docId, "qwer-asdf-zxcv"))
  .returning()
```

### Eliminare un record

```typescript
await db
  .delete(sheets)
  .where(eq(sheets.docId, "qwer-asdf-zxcv"))
```

### Eliminare tutti i record

```typescript
await db.delete(sheets)
```

## Gestione Modifiche allo Schema

### Quando modifichi un file `server/db/*-models.ts`

1. **Genera la nuova migrazione:**
   ```bash
   npm run db:generate -- --name descrizione_modifica
   ```
   (senza `--name`, Drizzle Kit assegna un nome casuale)

2. **Controlla il SQL generato** in `drizzle/`.

3. **Applica la migrazione:**
   ```bash
   npm run db:migrate
   ```

### Aggiungere una nuova tabella

Aggiungi la tabella in un file `server/db/*-models.ts` (o creane uno nuovo e registralo in `drizzle.config.ts` e in `server/db/config.ts`):

```typescript
import { integer, pgTable, serial, text, timestamp } from 'drizzle-orm/pg-core'

export const articles = pgTable('Article', {
  id: serial('id').primaryKey(),
  title: text('title').notNull(),
  content: text('content'),
  createdAt: timestamp('createdAt', { precision: 3 }).notNull().defaultNow(),
})
```

Poi:

```bash
npm run db:generate -- --name add_articles
npm run db:migrate
```

### Aggiungere una colonna

```typescript
export const sheets = pgTable('Sheet', {
  // ... colonne esistenti
  newField: text('newField'), // opzionale
})
```

```bash
npm run db:generate -- --name add_new_field
npm run db:migrate
```

### Rinominare o eliminare colonne

Drizzle Kit può generare la `DROP`/`RENAME` automaticamente, ma **verifica sempre il SQL generato** prima di applicare: per rinominare una colonna con dati esistenti potrebbe essere meglio scrivere manualmente `ALTER TABLE ... RENAME COLUMN`.

### Validators Valibot

In ogni file `server/db/*-models.ts` gli schemi sono generati automaticamente dalla tabella:

```typescript
import { createInsertSchema, createSelectSchema, createUpdateSchema } from 'drizzle-valibot'
import { sheets } from './sheet-models'

export const SheetInsertSchema = createInsertSchema(sheets)
export const SheetSelectSchema = createSelectSchema(sheets)
export const SheetUpdateSchema = createUpdateSchema(sheets)
```

Per aggiungere regole di validazione personalizzate, passa un override come secondo argomento (es. `v.pipe(schema, v.email())` per email).

## Comandi Utili

| Comando | Descrizione |
|---------|-------------|
| `npm run db:generate` | Genera file SQL in `drizzle/` dallo schema TypeScript |
| `npm run db:migrate` | Applica le migrazioni al database |
| `npm run db:push` | Sincronizza lo schema direttamente col DB (senza migrazioni, solo dev) |
| `npm run db:studio` | Apre Drizzle Studio (interfaccia web) |
| `npx nuxi task run populate` | Popola Todo e Sheet con dati di test (richiede dev server attivo) |

### Visualizzare il database

```bash
docker compose exec nuxt-vue-app npm run db:studio
```
Apre un'interfaccia web (la porta è mostrata nel terminale, tipicamente `https://local.drizzle.studio`).

### Reset completo del database

Non esiste un equivalente diretto di `prisma migrate reset`. Per ripartire da zero:

```bash
# Dall'interno del container postgres
docker compose exec nuxt-vue-db psql -U postgres -d nuxt_db -c "DROP SCHEMA public CASCADE; CREATE SCHEMA public;"

# Poi riapplica le migrazioni
docker compose exec nuxt-vue-app npm run db:migrate
```

**Attenzione:** Elimina TUTTI i dati!

## Script di Automazione

Tutti i comandi possono essere eseguiti dentro il container Docker (dove `DATABASE_URL` è già configurata):

```bash
docker compose exec nuxt-vue-app npm run db:generate -- --name nome_migrazione
docker compose exec nuxt-vue-app npm run db:migrate
```

Oppure in locale, purché `DATABASE_URL` sia impostata nell'ambiente o in un file `.env` (letto da `drizzle.config.ts` via `dotenv`).

## Troubleshooting

### Errore: "relation does not exist"
**Causa:** Le tabelle non sono state create nel database.
**Soluzione:**
```bash
npm run db:migrate
```

### Errore in `db:generate` dopo aver modificato lo schema
**Causa:** Snapshot di Drizzle Kit disallineato.
**Soluzione:** Controlla `drizzle/meta/_journal.json` e la cartella `drizzle/meta/`; se necessario elimina la migrazione non ancora applicata e rigenera.

### Errore: "column already exists" in migrate
**Causa:** Il database è stato modificato manualmente o ha tabelle create da altri tool (es. vecchie migrazioni Prisma).
**Soluzione:** Allinea lo stato del DB con le migrazioni Drizzle, oppure resetta lo schema come descritto sopra.

## Best Practices

1. **Backup prima di modifiche rischiose**
2. **Testa in sviluppo prima di produzione**
3. **Usa nomi descrittivi per le migrazioni** (`--name`)
4. **Commita sempre le migrazioni nel git** (cartella `drizzle/`)
5. **Non modificare manualmente il database** - usa sempre `db:generate` + `db:migrate` o `db:push` in dev
6. **Mai eseguire `db:push` in produzione** - usa solo `db:migrate`
