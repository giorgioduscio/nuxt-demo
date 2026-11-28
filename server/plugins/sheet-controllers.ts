import { CrudGenerator } from '~~/server/_crud_generator'
import { sheets } from '~~/server/db/sheet-models'
import { Sheet, SheetSchema } from '../lib/sheet-models'


export default defineNitroPlugin(async (nitroApp) => {  
  
  // esempi di prova
  const testSheets :Sheet[] = [
      // PRIMO DOCUMENTO
      {
          id: "qwer-asdf-zxcv",
          title: "Documento di prova",
          sections: [
              {
                  id: "a1",
                  className: "p-2 border",
                  text: "",
                  sections: [
                      {
                          id: "a11",
                          className: "btn btn-secondary",
                          text: "Elemento 1",
                          sections: []
                      },
                      {
                          id: "a12",
                          className: "btn btn-primary",
                          text: "Elemento 2",
                          sections: []
                      },
                  ]
              },
              {
                  id: "b1",
                  className: "row",
                  text: "",
                  sections: [
                      {
                          id: "b11",
                          className: "text-bg-primary col-12 col-sm-6",
                          text: "Elemento 1",
                          sections: []
                      },
                      {
                          id: "b12",
                          className: "text-bg-success col-12 col-sm-6",
                          text: "Elemento 2",
                          sections: []
                      },
                      {
                          id: "b13",
                          className: "text-bg-warning col-12 col-sm-6",
                          text: "Elemento 3",
                          sections: []
                      },
                  ]
              },
          ]
      }   
  ]

  const sheetsCrud = new CrudGenerator<Sheet, any>({
    table: sheets,                 // tabella Drizzle "Sheet"
    schema: SheetSchema,
    uniqueField: 'docId',          // il tuo campo univoco su DB
    jsonFields: ['sections'],      // serializzato/deserializzato automaticamente
    fieldMapping: {
      id: 'docId'                  // body.id → DB docId
    },
    testData: testSheets    // usa testSheets esistenti
  })

  // CREATE
  nitroApp.router.add('/api/sheets',      (event:any) => sheetsCrud.create(event),   'post')
  nitroApp.router.add('/api/sheets/test', (event:any) => sheetsCrud.createTests(),   'post')
  // READ 
  nitroApp.router.add('/api/sheets',      (event:any) => sheetsCrud.readAll(event),  'get')
  nitroApp.router.add('/api/sheets/:id',  (event:any) => sheetsCrud.readOne(event),  'get')
  // UPDATE
  nitroApp.router.add('/api/sheets/:id',  (event:any) => sheetsCrud.update(event),   'put')
  // DELETE
  nitroApp.router.add('/api/sheets/:id',  (event:any) => sheetsCrud.delete(event),   'delete')
})
