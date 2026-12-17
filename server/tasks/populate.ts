// comando: docker compose exec nuxt-vue-app npx nuxi task run populate

import { db } from '../db/config'
import { todos } from '../db/todo-models'
import { sheets } from '../db/sheet-models'
import type { Sheet } from '../lib/sheet-models'

export default defineTask({
  meta: {
    name: 'populate',
    description: 'Svuota e popola le tabelle Todo e Sheet con dati di test',
  },
  async run() {
    const todoResult = await POPULATE_TESTS()
    const sheetResult = await POPULATE_SHEETS()
    return { result: `\n${todoResult.result}\n${sheetResult.result}` }
  },
})


// TODO
async function POPULATE_TESTS() {
  const testTodos = [
    { text: 'Imparare Drizzle ORM', completed: false },
    { text: 'Completare la documentazione', completed: true },
    { text: 'Testare le API con curl', completed: false },
  ]
  // reset
  await db.delete(todos)
  // Popola Todo
  await db.insert(todos).values(testTodos)
  return { result: `TODO :: ${testTodos.length} items` }
}


// FOGLI
// gerarchia: riga > colonna > paragrafo
async function POPULATE_SHEETS() {
    const testSheets :Sheet[] = [
        {
            id: 'empty-0000-void',
            title: 'Vuoto',
            sections: []
        },
        {
            id: 'abcd-1234-abcd',
            title: 'Completo',
            sections: [
                // riga
                {
                    className: 'row', sections: [
                        // colonna
                        {
                            className: 'col-sm-6', sections: [
                                // paragrafi
                                { className: 'p-2', text: 'Paragrafo 1.1.1', icon: '' },
                                { className: 'p-2', text: 'Paragrafo 1.1.2', icon: '' },
                            ]
                        },
                        {
                            className: 'col-sm-6', sections: [
                                { className: 'p-2', text: 'Paragrafo 1.2.1', icon: '' },
                                { className: 'p-2', text: 'Paragrafo 1.2.2', icon: '' },
                            ]
                        },
                    ]
                },
            ],
        },
        {
            id: 'qwerty-5678-qwerty',
            title: 'Realistico',
            sections: [
                // Contatti
                {
                    className: 'row small', sections: [
                        {
                            className: 'col-sm', sections: [
                                { className: '', text: 'Email:', icon: '' },
                                { className: 'fw-bold', text: 'giuseppe.verdi@example.com', icon: '' },
                            ]
                        },
                        {
                            className: 'col-sm', sections: [
                                { className: '', text: 'Telefono:', icon: '' },
                                { className: 'fw-bold', text: '+39 123 456 7890', icon: '' },
                            ]
                        },
                        {
                            className: 'col-sm', sections: [
                                { className: '', text: 'Indirizzo:', icon: '' },
                                { className: 'fw-bold', text: 'Via Roma 123, 00100 Roma', icon: '' },
                            ]
                        },
                        {
                            className: 'col-sm', sections: [
                                { className: '', text: 'Sito web:', icon: '' },
                                { className: 'fw-bold', text: 'www.giuseppeverdi.com', icon: '' },
                            ]
                        },
                    ]
                },
                // Header
                {
                    className: 'row', sections: [
                        {
                            className: 'col-sm-auto', sections: [
                                { className: 'h-150px w-150px text-bg-info rounded-circle d-flex align-items-center justify-content-center', text: 'Immagine', icon: '' },
                            ]
                        },
                        {
                            className: 'col-sm', sections: [
                                { className: 'h4', text: 'Giuseppe Verdi', icon: '' },
                                { className: 'h6', text: 'Full Stack Developer', icon: '' },
                                { className: '', text: 'Lavoratore appassionato di tecnologia e design', icon: '' },
                            ]
                        },
                    ]
                },
                // main
                {
                    className: 'row', sections: [
                        {
                            className: 'col-sm-4', sections: [
                                { className: 'w-100 h4', text: 'Competenze', icon: '' },
                                { className: 'flex-grow-1 btn btn-primary', text: 'HTML', icon: '' },
                                { className: 'flex-grow-1 btn btn-primary', text: 'CSS', icon: '' },
                                { className: 'flex-grow-1 btn btn-primary', text: 'JavaScript', icon: '' },
                                { className: 'flex-grow-1 btn btn-primary', text: 'TypeScript', icon: '' },
                                { className: 'flex-grow-1 btn btn-primary', text: 'Python', icon: '' },
                                { className: 'flex-grow-1 btn btn-primary', text: 'React', icon: '' },
                                { className: 'flex-grow-1 btn btn-primary', text: 'Vue', icon: '' },
                                { className: 'flex-grow-1 btn btn-primary', text: 'Angular', icon: '' },
                            ]
                        },
                        {
                            className: 'col-sm-8', sections: [
                                { className: 'p-3', text: '', icon: '' },
                                { className: 'fw-bold', text: '2023', icon: '' },
                                { className: 'h6', text: 'Verdini.srl', icon: '' },
                                { className: '', text: 'Monitoraggio e manutenzione sistemi IT', icon: '' },
                                { className: 'p-3', text: '', icon: '' },
                                { className: 'fw-bold', text: '2022', icon: '' },
                                { className: 'h6', text: 'Rossani.spa', icon: '' },
                                { className: '', text: 'Monitoraggio e manutenzione sistemi IT', icon: '' },
                            ]
                        },
                    ]
                },
                // Footer
                {
                    className: 'm-3 alert alert-info', sections: [
                        {
                            className: 'col-sm', sections: [
                                { className: '', text: 'Footer', icon: '' }
                            ]
                        }
                    ]
                }
            ],
        },
    ]
    // Svuota le tabelle
    await db.delete(sheets)

    // Popola Sheet (sections è una colonna text: salviamo JSON.stringify)
    const _sheets = testSheets.map(sheet => ({
        id: sheet.id,
        title: sheet.title,
        sections: JSON.stringify(sheet.sections)
    }))
    await db.insert(sheets).values(_sheets)
    return { result: `SHEET :: ${testSheets.length} items` }
}
