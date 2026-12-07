import type { Sheet } from '~~/server/lib/sheet-models.ts'

// proporzioni delle colonne: nome → classi bootstrap delle colonne
export const COLUMN_PROPORTIONS = {
    'Singola': ['col-12'],
    'Doppia': ['col-sm-6', 'col-sm-6'],
    'Tripla': ['col-sm-4', 'col-sm-4', 'col-sm-4'],
    'Aside sinistra': ['col-sm-4', 'col-sm-8'],
    'Aside destra': ['col-sm-8', 'col-sm-4'],
    'Quarteri': ['col-sm-3', 'col-sm-3', 'col-sm-3', 'col-sm-3'],
} as const

// logica della pagina CV: fetch della sheet e operazioni sui nodi
// della gerarchia (coords = indici per scendere layout > part > section > paragraph)
export function useCvSheet(id: string) {
    // READ
    const {data: sheet} = useFetch<Sheet>(`/api/sheets/${id}`, { deep: true })
    const GDPR_TEXT = 'Autorizzo il trattamento dei miei dati personali presenti nel CV ai sensi del Decreto Legislativo 30 giugno 2003, n. 196 "Codice in materia di protezione dei dati personali" e dell\'art. 13 del GDPR (Regolamento UE 2016/679).'

    // helper: trova un elemento specifico nella gerarchia sheet.
    // scorre TUTTE le coords: coords = percorso completo dell'elemento
    // (coords vuote → ritorna la root sheet)
    function findElement(...coords: number[]) {
        if(!sheet.value) return console.error('Sheet not found')

        let el: any = sheet.value
        for (const i of coords) {
            el = el?.sections?.[i]
            if (!el) return console.error('Percorso non valido:', coords)
        }
        return el
    }
    // nodo vuoto della gerarchia sheet
    function emptyNode(): any {
        return {
            id: crypto.randomUUID(),
            className: '',
            role: '',
            icon: '',
            type: '',
            text: '',
            sections: [],
        }
    }
    // CREATE
    // coords = indici per scendere la gerarchia (layout > part > section > paragraph).
    // i livelli intermedi mancanti vengono creati automaticamente;
    // l'ultimo numero è la posizione di inserimento: -1 → in cima (unshift), altrimenti splice(index, 0, node)
    function sheet_create(...coords: number[]) {
        if(!sheet.value) return console.error('Sheet not found')
        if(!coords.length) return console.error('Nessuna coordinata passata')

        // scende la gerarchia creando i livelli mancanti
        let parent: any = sheet.value
        coords.slice(0, -1).forEach((i, depth) => {
            const idx = i < 0 ? 0 : i
            if (!parent.sections[idx]) parent.sections[idx] = emptyNode()
            parent = parent.sections[idx]
        })

        const node = emptyNode()
        const index = coords[coords.length - 1]!
        if (index === undefined) return console.error('Indice non valido')
        if (index < 0) parent.sections.unshift(node)
        else parent.sections.splice(index, 0, node)
        return node
    }

    // crea una sezione con le colonne della proporzione scelta e un primo input per colonna
    async function sheet_create_section(proportion: string, position: number) {
        if(!sheet.value) return console.error('Sheet not found')
        if(!sheet.value.sections) sheet.value.sections = []

        const row = emptyNode()
        row.className = 'row'

        const columns = COLUMN_PROPORTIONS[proportion as keyof typeof COLUMN_PROPORTIONS] ?? ['col-12']

        let firstParagraph: any = null
        columns.forEach((colClass) => {
            const column = emptyNode()
            column.className = colClass

            const group = emptyNode()
            const paragraph = emptyNode()

            group.sections = [paragraph]
            column.sections = [group]
            row.sections.push(column)

            firstParagraph ??= paragraph
        })

        sheet.value.sections.splice(position, 0, row)
        await nextTick()
        focusParagraph(firstParagraph)
        return row
    }

    const addSectionTop = (proportion: string) => sheet_create_section(proportion, 0)
    const addSectionBottom = (proportion: string) => sheet_create_section(proportion, sheet.value?.sections?.length ?? 0)

    // DELETE
    // stessa logica delle coords di sheet_create: gli indici arrivano fino al genitore,
    // l'ultimo indica l'elemento da rimuovere
    function sheet_delete(...coords: number[]) {
        if(!coords.length) return console.error('Nessuna coordinata passata')

        // genitore = path senza l'ultimo indice (quello dell'elemento da eliminare)
        const target = findElement(...coords.slice(0, -1))
        if (!target) return

        const index = coords[coords.length - 1]!
        target.sections.splice(index, 1)
    }

    // UPDATE
    function sheet_update(coords: number[], key: 'className' | 'role' | 'icon' | 'type' | 'text', e: Event) {
        if(!coords.length) return console.error('Nessuna coordinata passata')

        const input = e.currentTarget as HTMLElement
        const newValue = input.textContent || ''

        // genitore = path senza l'ultimo indice (quello dell'elemento da aggiornare)
        const target = findElement(...coords.slice(0, -1))
        if (!target) return console.error("Livello gerarchico non trovato");

        const index = coords[coords.length - 1]!
        const element = target.sections[index]
        if (!element) return console.error('Elemento non trovato:', coords)
        element[key] = newValue
    }

    function focusParagraph(node: any) {
        if (!node) return
        const el = document.querySelector<HTMLElement>(`[data-pid="${node.id}"]`)
        if (!el) return
        el.focus()
        const range = document.createRange()
        range.selectNodeContents(el)
        range.collapse(false)
        const sel = window.getSelection()
        sel?.removeAllRanges()
        sel?.addRange(range)
    }

    // INVIO su un paragrafo → crea un nuovo paragrafo sotto e gli dà il focus
    async function paragraph_enter(l: number, p: number, s: number, pi: number) {
        const node = sheet_create(l, p, s, pi + 1)
        if (!node) return
        await nextTick()
        focusParagraph(node)
    }

    return {
        sheet,
        COLUMN_PROPORTIONS,
        addSectionTop,
        addSectionBottom,
        sheet_delete,
        sheet_update,
        paragraph_enter,
    }
}
