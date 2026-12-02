import { CrudGenerator } from '~~/server/_crud_generator'
import { sheets } from '~~/server/db/sheet-models'
import { Sheet, SheetSchema } from '../lib/sheet-models'


export default defineNitroPlugin(async (nitroApp) => {
  const sheetsCrud = new CrudGenerator<Sheet, any>({
    table: sheets,                 // tabella Drizzle "Sheet"
    schema: SheetSchema,
    jsonFields: ['sections'],      // serializzato/deserializzato automaticamente
  })

  // CREATE
  nitroApp.router.add('/api/sheets',      (event:any) => sheetsCrud.create(event),   'post')
  // READ
  nitroApp.router.add('/api/sheets',      (event:any) => sheetsCrud.readAll(event),  'get')
  nitroApp.router.add('/api/sheets/:id',  (event:any) => sheetsCrud.readOne(event),  'get')
  // UPDATE
  nitroApp.router.add('/api/sheets/:id',  (event:any) => sheetsCrud.update(event),   'put')
  // DELETE
  nitroApp.router.add('/api/sheets/:id',  (event:any) => sheetsCrud.delete(event),   'delete')
})
