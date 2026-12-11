import type { Sheet } from '~~/server/lib/sheet-models.ts'
import { toast } from '~~/tools/feedbacksUI'

// nodo della gerarchia a qualsiasi profondità:
// lo schema è fisso a 4 livelli, ma questi metodi lavorano su sotto-alberi generici
type SheetTreeNode = {
  id: string
  className: string
  icon: string
  type: string
  text: string
  sections: SheetTreeNode[]
}

// si occupa delle operazioni sui nodi
export const useCvSheet = defineStore('cv-sheet', () => {
  const route = useRoute()
  const cv = new class {
    // READ
    id = ref(route.params.id as string)
    readonly read = useFetch<Sheet>(() => `/api/sheets/${this.id.value}`, { deep: true })
    sheet = computed(() => this.read.data.value)
    GDPR_TEXT = 'Autorizzo il trattamento dei miei dati personali presenti nel CV ai sensi del Decreto Legislativo 30 giugno 2003, n. 196 "Codice in materia di protezione dei dati personali" e dell\'art. 13 del GDPR (Regolamento UE 2016/679).'

    // trova un elemento in base alle coordinate (indici di path nella gerarchia)
    find_element = (...coords: number[]): SheetTreeNode | undefined => {
      if (!this.sheet.value) {
        console.error('Sheet not found')
        return undefined
      }
      let el: SheetTreeNode | undefined = this.sheet.value as unknown as SheetTreeNode
      for (const i of coords) {
        el = el?.sections[i]
        if (!el) {
          console.error('Percorso non valido:', coords)
          return undefined
        }
      }
      return el
    }

    // nodo vuoto della gerarchia sheet (py-2 di default, i paragrafi passano '')
    empty_node = (className = 'py-2'): SheetTreeNode => {
      return {
        id: crypto.randomUUID(),
        className,
        icon: '',
        type: '',
        text: '',
        sections: [],
      }
    }

    // CREATE
    // coords = indici per scendere la gerarchia (layout > part > section > paragraph).
    // i livelli intermedi mancanti vengono creati automaticamente;
    // l'ultimo numero è la posizione di inserimento: < 0 → in cima (unshift), altrimenti splice(index, 0, node)
    sheet_create = (...coords: number[]): SheetTreeNode | undefined => {
      if (!this.sheet.value) {
        console.error('Sheet not found')
        return undefined
      }
      if (!coords.length) {
        console.error('Nessuna coordinata passata')
        return undefined
      }

      // scende la gerarchia creando i livelli mancanti
      let parent = this.sheet.value as unknown as SheetTreeNode
      for (const i of coords.slice(0, -1)) {
        const idx = i < 0 ? 0 : i
        if (!parent.sections[idx]) parent.sections[idx] = this.empty_node()
        parent = parent.sections[idx]!
      }

      const node = this.empty_node()
      const index = coords[coords.length - 1]!
      if (index === undefined) {
        console.error('Indice non valido')
        return undefined
      }
      if (index < 0) parent.sections.unshift(node)
      else parent.sections.splice(index, 0, node)
      return node
    }

    // costruisce la riga con le colonne scelte e un primo paragrafo
    build_row = (columns: string[]) => {
      const row = this.empty_node()
      row.className = 'row py-2'

      let firstParagraph: SheetTreeNode | null = null
      columns.forEach((colClass) => {
        const column = this.empty_node()
        column.className = `${colClass} py-2`

        const group = this.empty_node()
        group.className = 'py-2'
        const paragraph = this.empty_node('')

        group.sections = [paragraph]
        column.sections = [group]
        row.sections.push(column)

        firstParagraph ??= paragraph
      })

      return { row, firstParagraph }
    }

    // crea una riga in posizione `position` tra le sezioni radice della sheet
    sheet_create_section = async (columns: string[], position: number) => {
      if (!this.sheet.value) {
        console.error('Sheet not found')
        return undefined
      }
      if (!this.sheet.value.sections) this.sheet.value.sections = []

      const { row, firstParagraph } = this.build_row(columns)
      ;(this.sheet.value.sections as unknown as SheetTreeNode[]).splice(position, 0, row)
      await nextTick()
      this.focus_paragraph(firstParagraph)
      return row
    }

    add_section_top = (columns: string[]) => this.sheet_create_section(columns, 0)
    add_section_bottom = (columns: string[]) => this.sheet_create_section(columns, this.sheet.value?.sections?.length ?? 0)

    // inserisce la riga come fratello del nodo in coords (sopra/sotto),
    // stesso livello gerarchico del target
    sheet_insert_sibling = async (coords: number[], columns: string[], where: 'above' | 'below') => {
      if (!coords.length) {
        console.error('Nessuna coordinata passata')
        return undefined
      }

      // genitore = path senza l'ultimo indice (quello del nodo di riferimento)
      const parent = this.find_element(...coords.slice(0, -1))
      if (!parent?.sections) return console.error('Genitore non trovato:', coords)

      const { row, firstParagraph } = this.build_row(columns)
      const index = coords[coords.length - 1]!
      parent.sections.splice(where === 'above' ? index : index + 1, 0, row)
      await nextTick()
      this.focus_paragraph(firstParagraph)
      return row
    }

    // DELETE
    // coords come sheet_create: gli indici arrivano fino al genitore,
    // l'ultimo indica l'elemento da rimuovere
    sheet_delete = (...coords: number[]) => {
      if (!coords.length) return console.error('Nessuna coordinata passata')

      // genitore = path senza l'ultimo indice (quello dell'elemento da eliminare)
      const target = this.find_element(...coords.slice(0, -1))
      if (!target) return

      const index = coords[coords.length - 1]!
      target.sections.splice(index, 1)
    }

    // UPDATE
    // scrive in `key` il textContent dell'elemento che ha generato l'evento
    sheet_update = (coords: number[], key: 'className' | 'icon' | 'type' | 'text', e: Event) => {
      if (!coords.length) return console.error('Nessuna coordinata passata')

      const input = e.currentTarget as HTMLElement
      const newValue = input.textContent || ''

      // genitore = path senza l'ultimo indice (quello dell'elemento da aggiornare)
      const target = this.find_element(...coords.slice(0, -1))
      if (!target) return console.error("Livello gerarchico non trovato");

      const index = coords[coords.length - 1]!
      const element = target.sections[index]
      if (!element) return console.error('Elemento non trovato:', coords)
      element[key] = newValue
    }

    // porta il focus nel paragrafo (fine del contenuto) usando data-pid
    focus_paragraph = (node: SheetTreeNode | null | undefined) => {
      if (!node) return console.error("nodo non trovato");
      const el = document.querySelector<HTMLElement>(`[data-pid="${node.id}"]`)
      if (!el) return console.error("Elemento non trovato");
      el.focus()

      const range = document.createRange()
      range.selectNodeContents(el)
      range.collapse(false)
      const sel = window.getSelection()
      sel?.removeAllRanges()
      sel?.addRange(range)
    }

    // INVIO su un paragrafo → crea un nuovo paragrafo sotto e gli dà il focus
    paragraph_enter = async (l: number, p: number, s: number, pi: number) => {
      const node = this.sheet_create(l, p, s, pi + 1)
      if (!node) return console.error("Nodo non trovato");
      node.className = '' // i paragrafi non hanno py-2

      await nextTick()
      this.focus_paragraph(node)
    }
  }

  // titolo del documento
  watchEffect(() => {
    if (cv.sheet.value) document.title = `CV - ${cv.sheet.value.title || ''}`;
    toast.warning("Pagina in sviluppo")
  })

  return cv
})



// si occupa di interfaccia e interazione con l'utente (selezione, doppio click, modale)
export const useInteractions = defineStore('cv-interactions', () => {
  const cv = useCvSheet()

  return new class {
    // coords dell'elemento selezionato
    node_coordinates = ref<number[]>([])

    // proporzioni delle colonne: nome → classi bootstrap delle colonne
    readonly column_proportions = {
      'Singola': ['col-12'],
      'Doppia': ['col-sm-6', 'col-sm-6'],
      'Tripla': ['col-sm-4', 'col-sm-4', 'col-sm-4'],
      'Aside sinistra': ['col-sm-4', 'col-sm-8'],
      'Aside destra': ['col-sm-8', 'col-sm-4'],
      'Aside laterali': ['col-sm-3', 'col-sm-6', 'col-sm-3'],
    }

    // target e funzione impostati dalla toolbar per l'inserimento via modale
    modal_target = ref<number[] | null>(null)
    modal_function = ref<((columns: string[]) => void) | null>(null)

    set_coordinates = (params?: number[]) => {
      this.node_coordinates.value = params?.length ? params : []
    }

    // true se le coords corrispondono all'elemento selezionato (target_node)
    is_target = (...coords: number[]) => {
      const current = this.node_coordinates.value
      return coords.length === current.length && coords.every((c, i) => c === current[i])
    }

    // nodo selezionato dall'utente (riferimento live: le modifiche al template scrivono sui dati)
    target_node = computed(() => {
      return cv.find_element(...this.node_coordinates.value)
    })

    // proporzione scelta nella modale:
    // risolve label → classi colonna, poi se aperta dalla toolbar esegue la funzione
    // impostata (insert sopra/sotto il target), altrimenti aggiunge una sezione in fondo
    on_proportion = (label: string) => {
      const columns = this.column_proportions[label as keyof typeof this.column_proportions]
      if (!columns) return console.error('Proporzione sconosciuta:', label)
      if (this.modal_function.value) this.modal_function.value(columns)
      else cv.add_section_bottom(columns)
      this.modal_function.value = null
      this.modal_target.value = null
    }

    // doppio click su un elemento → crea un figlio vuoto nella posizione Y del click
    // e lo seleziona (coords = path dell'elemento cliccato)
    on_dblclick = (coords: number[], e: MouseEvent) => {
      const parent = cv.find_element(...coords)
      if (!parent?.sections) return console.error('Elemento non trovato:', coords)

      // indice in base alla posizione Y del click: prima dei figli il cui centro è sotto il cursore
      const el = e.currentTarget as HTMLElement
      const domChildren = Array.from(el.querySelectorAll(':scope > [data-element]'))
      const y = e.clientY
      let index = domChildren.length
      for (const [i, child] of domChildren.entries()) {
        const rect = child.getBoundingClientRect()
        if (y < rect.top + rect.height / 2) {
          index = i
          break
        }
      }

      const node = cv.sheet_create(...coords, index)
      if (!node) return
      this.set_coordinates([...coords, index])
    }
  }
})
