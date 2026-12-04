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
                // layout
                {
                    id: 'a1', className: 'container', text: 'Layout', icon: '', sections: [
                        // parte
                        {
                            id: 'a11', className: 'row', text: 'Main', icon: '', type: '', sections: [
                                // sezione
                                {
                                    id: 'a111', className: 'col-sm-6', text: 'Sezione 1', icon: '', type: '', sections: [
                                        // paragrafo
                                        { id: 'a1111', className: 'p-2', text: 'Paragrafo 1.1.1', icon: '', type: '' },
                                        { id: 'a1112', className: 'p-2', text: 'Paragrafo 1.1.2', icon: '', type: '' },
                                    ]
                                },
                                {
                                    id: 'a112', className: 'col-sm-6', text: 'Sezione 2', icon: '', type: '', sections: [
                                        { id: 'a1121', className: 'p-2', text: 'Paragrafo 1.2.1', icon: '', type: '' },
                                        { id: 'a1122', className: 'p-2', text: 'Paragrafo 1.2.2', icon: '', type: '' },
                                    ]
                                },
                            ]
                        },
                    ],
                    type: ''
                },
            ],
        },
        {
            id: 'qwerty-5678-qwerty',
            title: 'Realistico',
            sections: [
                // Contatti
                {
                    id: 'contatti', className: 'row small', text: 'Contatti', icon: '', sections: [
                        {
                            id: 'contatti-email', className: 'col-sm', text: ':email', icon: '', type: '', sections: [
                                {
                                    id: 'contatti-email-titolo', className: '', text: 'Email:', icon: '', type: '', sections: [
                                        { id: 'contatti-email-valore', className: 'fw-bold', text: 'giuseppe.verdi@example.com', icon: '', type: '' },
                                    ]
                                },
                            ]
                        },
                        {
                            id: 'contatti-tel', className: 'col-sm', text: ':telefono', icon: '', type: '', sections: [
                                {
                                    id: 'contatti-tel-titolo', className: '', text: 'Telefono:', icon: '', type: '', sections: [
                                        { id: 'contatti-tel-valore', className: 'fw-bold', text: '+39 123 456 7890', icon: '', type: '' },
                                    ]
                                },
                            ]
                        },
                        {
                            id: 'contatti-indirizzo', className: 'col-sm', text: ':indirizzo', icon: '', type: '', sections: [
                                {
                                    id: 'contatti-indirizzo-titolo', className: '', text: 'Indirizzo:', icon: '', type: '', sections: [
                                        { id: 'contatti-indirizzo-valore', className: 'fw-bold', text: 'Via Roma 123, 00100 Roma', icon: '', type: '' },
                                    ]
                                },
                            ]
                        },
                        {
                            id: 'contatti-web', className: 'col-sm', text: ':sito', icon: '', type: '', sections: [
                                {
                                    id: 'contatti-web-titolo', className: '', text: 'Sito web:', icon: '', type: '', sections: [
                                        { id: 'contatti-web-valore', className: 'fw-bold', text: 'www.giuseppeverdi.com', icon: '', type: '' },
                                    ]
                                },
                            ]
                        },
                    ],
                    type: ''
                },
                // Header
                {
                    id: 'header', className: 'row', text: 'Header', icon: '', sections: [
                        {
                            id: 'header-immagine', className: 'col-sm-auto', text: ':foto', icon: '', type: '', sections: [
                                { id: 'header-immagine-sezione', className: 'h-150px w-150px text-bg-info rounded-circle d-flex align-items-center justify-content-center', text: 'Immagine', icon: '', type: '', sections: [] },
                            ]
                        },
                        {
                            id: 'header-testo', className: 'col-sm', text: 'Intestazione', icon: '', type: '', sections: [
                                { id: 'header-testo-nome', className: 'h4', text: 'Giuseppe Verdi', icon: '', type: '', sections: [] },
                                { id: 'header-testo-ruolo', className: 'h6', text: 'Full Stack Developer', icon: '', type: '', sections: [] },
                                { id: 'header-testo-desc', className: '', text: 'Lavoratore appassionato di tecnologia e design', icon: '', type: '', sections: [] },
                            ]
                        },
                    ],
                    type: ''
                },
                // main
                {
                    id: 'main', className: 'row', text: 'Main', icon: '', sections: [
                        {
                            id: 'main-altro', className: 'col-sm-4', text: ':altro', icon: '', type: '', sections: [
                                {
                                    id: 'competenze', className: 'w-100 h4', text: 'Competenze', icon: '', type: '', sections: [
                                        { id: 'html', className: 'flex-grow-1 btn btn-primary', text: 'HTML', icon: '', type: '' },
                                        { id: 'css', className: 'flex-grow-1 btn btn-primary', text: 'CSS', icon: '', type: '' },
                                        { id: 'js', className: 'flex-grow-1 btn btn-primary', text: 'JavaScript', icon: '', type: '' },
                                        { id: 'ts', className: 'flex-grow-1 btn btn-primary', text: 'TypeScript', icon: '', type: '' },
                                        { id: 'python', className: 'flex-grow-1 btn btn-primary', text: 'Python', icon: '', type: '' },
                                        { id: 'react', className: 'flex-grow-1 btn btn-primary', text: 'React', icon: '', type: '' },
                                        { id: 'vue', className: 'flex-grow-1 btn btn-primary', text: 'Vue', icon: '', type: '' },
                                        { id: 'angular', className: 'flex-grow-1 btn btn-primary', text: 'Angular', icon: '', type: '' },
                                    ]
                                },
                            ]
                        },
                        {
                            id: 'main-esperienze', className: 'col-sm-8', text: 'Esperienze', icon: '', type: '', sections: [
                                {
                                    id: 'esp-1', className: 'p-3', text: '', icon: '', type: '', sections: [
                                        { id: 'esp-1-anno', className: 'fw-bold', text: '2023', icon: '', type: '' },
                                        { id: 'esp-1-azienda', className: 'h6', text: 'Verdini.srl', icon: '', type: '' },
                                        { id: 'esp-1-desc', className: '', text: 'Monitoraggio e manutenzione sistemi IT', icon: '', type: '' },
                                    ]
                                },
                                {
                                    id: 'esp-2', className: 'p-3', text: '', icon: '', type: '', sections: [
                                        { id: 'esp-2-anno', className: 'fw-bold', text: '2022', icon: '', type: '' },
                                        { id: 'esp-2-azienda', className: 'h6', text: 'Rossani.spa', icon: '', type: '' },
                                        { id: 'esp-2-desc', className: '', text: 'Monitoraggio e manutenzione sistemi IT', icon: '', type: '' },
                                    ]
                                },
                            ]
                        },
                    ],
                    type: ''
                },
                // Footer
                {
                    id: 'footer', className: 'm-3 alert alert-info', text: 'Footer', icon: '', sections: [
                        {
                            id: 'footer-testo', className: '', text: 'Footer', icon: '', type: '', sections: [
                                { id: 'footer-paragrafo', className: '', text: 'Footer', icon: '', type: '', sections: [] }
                            ]
                        }
                    ],
                    type: ''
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


