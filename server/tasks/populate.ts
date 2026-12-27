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
            // COMPLETO: massima mole di dati — più righe, colonne e paragrafi,
            // documenti Tiptap JSON, classi testo/sfondo, paragrafi vuoti
            id: 'abcd-1234-abcd',
            title: 'Completo',
            sections: [
                // riga 1: tre colonne
                {
                    className: 'row py-2', sections: [
                        {
                            className: 'col-sm-4', sections: [
                                { className: 'h4', text: 'Colonna A', icon: '' },
                                { className: 'p-2', text: 'Paragrafo A1', icon: '' },
                                { className: 'p-2 text-bg-primary', text: 'Paragrafo con sfondo primario', icon: '' },
                                { className: 'p-2', text: '', icon: '' },
                            ]
                        },
                        {
                            className: 'col-sm-4', sections: [
                                { className: 'h4', text: 'Colonna B', icon: '' },
                                {
                                    className: 'p-2', icon: '',
                                    // documento Tiptap JSON completo
                                    text: {
                                        type: 'doc',
                                        content: [
                                            { type: 'heading', attrs: { level: 1 }, content: [{ type: 'text', text: 'titolo' }] },
                                            { type: 'paragraph', content: [{ type: 'text', text: 'testo grassetto' }] },
                                            { type: 'bulletList', content: [{ type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'lista puntata' }] }] }] },
                                            { type: 'horizontalRule' },
                                            { type: 'orderedList', attrs: { start: 1, type: null }, content: [{ type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'lista numerata' }] }] }] },
                                            { type: 'paragraph' },
                                        ],
                                    },
                                },
                            ]
                        },
                        {
                            className: 'col-sm-4', sections: [
                                { className: 'h4', text: 'Colonna C', icon: '' },
                                { className: 'p-2 text-bg-warning', text: 'Paragrafo giallo', icon: '' },
                                { className: 'p-2', text: 'Paragrafo C2', icon: '' },
                                { className: 'p-2', text: 'Paragrafo C3', icon: '' },
                            ]
                        },
                    ]
                },
                // riga 2: colonna singola con molti paragrafi
                {
                    className: 'row py-2', sections: [
                        {
                            className: 'col-12', sections: [
                                { className: 'h3', text: 'Sezione intera', icon: '' },
                                { className: 'p-2', text: 'P1', icon: '' },
                                { className: 'p-2', text: 'P2', icon: '' },
                                { className: 'p-2', text: 'P3', icon: '' },
                                { className: 'p-2', text: 'P4', icon: '' },
                                { className: 'p-2', text: 'P5', icon: '' },
                                { className: 'p-2', text: 'P6', icon: '' },
                                { className: 'p-2', text: 'P7', icon: '' },
                                { className: 'p-2', text: 'P8', icon: '' },
                            ]
                        },
                    ]
                },
                // riga 3: due colonne asimmetriche
                {
                    className: 'row py-2', sections: [
                        {
                            className: 'col-sm-8', sections: [
                                { className: 'h4', text: 'Ampia', icon: '' },
                                { className: 'p-2', text: 'Testo 8-1', icon: '' },
                                { className: 'p-2', text: 'Testo 8-2', icon: '' },
                                { className: 'p-2', text: 'Testo 8-3', icon: '' },
                                { className: 'p-2', text: 'Testo 8-4', icon: '' },
                            ]
                        },
                        {
                            className: 'col-sm-4', sections: [
                                { className: 'h4', text: 'Stretta', icon: '' },
                                { className: 'p-2', text: 'Testo 4-1', icon: '' },
                                { className: 'p-2', text: 'Testo 4-2', icon: '' },
                            ]
                        },
                    ]
                },
            ],
        },
        {
            // REALISTICO: un CV credibile — contatti, header, competenze,
            // esperienze con periodo/carica/descrizione, istruzione, footer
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
                    className: 'row align-items-center', sections: [
                        {
                            className: 'col-sm-auto', sections: [
                                { className: 'h-150px w-150px text-bg-info rounded-circle d-flex align-items-center justify-content-center', text: 'Immagine', icon: '' },
                            ]
                        },
                        {
                            className: 'col-sm', sections: [
                                { className: 'h4', text: 'Giuseppe Verdi', icon: '' },
                                { className: 'h6', text: 'Full Stack Developer', icon: '' },
                                { className: '', text: 'Sviluppatore con 8 anni di esperienza in applicazioni web e mobile', icon: '' },
                            ]
                        },
                    ]
                },
                // main: sidebar competenze + esperienze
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
                                { className: 'w-100 h4', text: 'Esperienze', icon: '' },
                                { className: 'p-3', text: '', icon: '' },
                                { className: 'fw-bold', text: '2023 — Presente', icon: '' },
                                { className: 'h6', text: 'Senior Developer — Verdini.srl', icon: '' },
                                { className: '', text: 'Progettazione e sviluppo di applicazioni web su misura', icon: '' },
                                { className: 'p-3', text: '', icon: '' },
                                { className: 'fw-bold', text: '2021 — 2023', icon: '' },
                                { className: 'h6', text: 'Frontend Developer — Rossani.spa', icon: '' },
                                { className: '', text: 'Implementazione di interfacce responsive e design system', icon: '' },
                                { className: 'p-3', text: '', icon: '' },
                                { className: 'fw-bold', text: '2019 — 2021', icon: '' },
                                { className: 'h6', text: 'Junior Developer — Bianchi.eur', icon: '' },
                                { className: '', text: 'Manutenzione siti e supporto al team di sviluppo', icon: '' },
                            ]
                        },
                    ]
                },
                // Istruzione e certificazioni
                {
                    className: 'row', sections: [
                        {
                            className: 'col-sm-6', sections: [
                                { className: 'w-100 h4', text: 'Istruzione', icon: '' },
                                { className: 'h6', text: 'Laurea in Informatica', icon: '' },
                                { className: '', text: 'Università degli Studi di Roma — 2019', icon: '' },
                            ]
                        },
                        {
                            className: 'col-sm-6', sections: [
                                { className: 'w-100 h4', text: 'Certificazioni', icon: '' },
                                { className: 'h6', text: 'AWS Certified Developer', icon: '' },
                                { className: '', text: 'Rilasciata nel 2022', icon: '' },
                            ]
                        },
                    ]
                },
                // Footer
                {
                    className: 'm-3 alert alert-info', sections: [
                        {
                            className: 'col-sm', sections: [
                                { className: '', text: 'Disponibile per nuove opportunità di lavoro', icon: '' }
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
