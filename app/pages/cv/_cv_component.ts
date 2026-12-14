import type { Sheet, SheetNode } from '~~/server/lib/sheet-models.ts'
import { ui_addCopyFeedback, ui_copy, ui_download, ui_paste, ui_upload } from '~~/tools/feedbacksUI'
import { toast } from '~~/tools/feedbacksUI'

// store della pagina CV: un'unica istanza con 3 aree di responsabilità
// CV = operazioni sul foglio, INTERACTIONS = interazione utente, SHARE = copia/incolla
export const useCvComponent = defineStore('cv-component', () => {
  const route = useRoute()

  // CV: fetch della sheet e operazioni sui nodi della gerarchia
  const CV = new class {
    // READ
    id = ref(route.params.id as string)
    sheet = useFetch<Sheet>(() => `/api/sheets/${this.id.value}`, { deep: true }).data
    GDPR_TEXT = 'Autorizzo il trattamento dei miei dati personali presenti nel CV ai sensi del Decreto Legislativo 30 giugno 2003, n. 196 "Codice in materia di protezione dei dati personali" e dell\'art. 13 del GDPR (Regolamento UE 2016/679).'

    // trova un elemento in base alle coordinate (indici di path nella gerarchia)
    find_element = (...coords: number[]): SheetNode | undefined => {
      if (!this.sheet.value) {
        console.error('Sheet not found')
        return undefined
      }
      let el: SheetNode | undefined = this.sheet.value as unknown as SheetNode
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
    empty_node = (className = 'py-2'): SheetNode => {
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
    sheet_create = (...coords: number[]): SheetNode | undefined => {
      if (!this.sheet.value) {
        console.error('Sheet not found')
        return undefined
      }
      if (!coords.length) {
        console.error('Nessuna coordinata passata')
        return undefined
      }

      HISTORY.push_state()

      // scende la gerarchia creando i livelli mancanti
      let parent = this.sheet.value as unknown as SheetNode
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

      let firstParagraph: SheetNode | null = null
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
      HISTORY.push_state()
      ;(this.sheet.value.sections as unknown as SheetNode[]).splice(position, 0, row)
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
      HISTORY.push_state()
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
      HISTORY.push_state()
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
      if (element[key] === newValue) return // niente cambiamento: niente snapshot
      element[key] = newValue
    }

    // porta il focus nel paragrafo (fine del contenuto) usando data-pid
    focus_paragraph = (node: SheetNode | null | undefined) => {
      if (!node) return console.error("nodo non trovato");
      const el = document.querySelector<HTMLElement>(`[data-pid="${node.id}"]`)
      if (!el) return console.error("Elemento non trovato");
      HISTORY.skip_next_push = true // focus programmato: non è una modifica utente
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


  // INTERACTIONS: selezione elemento, doppio click, modale proporzioni
  const INTERACTIONS = new class {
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
      return CV.find_element(...this.node_coordinates.value)
    })

    // proporzione scelta nella modale:
    // risolve label → classi colonna, poi se aperta dalla toolbar esegue la funzione
    // impostata (insert sopra/sotto il target), altrimenti aggiunge una sezione in fondo
    on_proportion = (label: string) => {
      const columns = this.column_proportions[label as keyof typeof this.column_proportions]
      if (!columns) return console.error('Proporzione sconosciuta:', label)
      if (this.modal_function.value) this.modal_function.value(columns)
      else CV.add_section_bottom(columns)
      this.modal_function.value = null
      this.modal_target.value = null
    }

    // doppio click su un elemento → crea un figlio vuoto nella posizione Y del click
    // e lo seleziona (coords = path dell'elemento cliccato)
    on_dblclick = (coords: number[], e: MouseEvent) => {
      const parent = CV.find_element(...coords)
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

      const node = CV.sheet_create(...coords, index)
      if (!node) return
      this.set_coordinates([...coords, index])
    }
  }


  // SHARE: condivisione dei dati (copia, incolla)
  const SHARE = new class {
    // copia l'intera sheet (JSON) negli appunti di sistema
    async copy() {
      if (!CV.sheet.value) return console.error('Sheet non disponibile')
      const ok = await ui_copy(JSON.stringify(CV.sheet.value))
      if (!ok) console.error('Copia negli appunti fallita')
    }

    // incolla la sheet dagli appunti: sostituisce tutto il contenuto,
    // preservando solo l'id del documento corrente
    async paste() {
      const text = await ui_paste()
      const current = CV.sheet.value
      if (!text || !current) return

      try {
        const parsed = JSON.parse(text)
        if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.sections)) {
          throw new Error('La clipboard non contiene una sheet valida')
        }
        HISTORY.push_state()
        CV.sheet.value = { ...parsed, id: current.id }
        INTERACTIONS.set_coordinates()
      } catch (err) {
        console.error('Incollo fallito:', err)
      }
    }

    // scarica la sheet come file JSON
    async download() {
      if (!CV.sheet.value) return console.error('Sheet non disponibile')
      const fileName = `cv-${CV.sheet.value.title || CV.id.value}`
      ui_download.json(CV.sheet.value, fileName)
    }

    // carica una sheet da file JSON: sostituisce tutto il contenuto,
    // preservando solo l'id del documento corrente
    async upload() {
      const current = CV.sheet.value
      if (!current) return console.error('Sheet non disponibile')

      try {
        const parsed = (await ui_upload.json<Sheet>()) as Sheet | null
        if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.sections)) {
          throw new Error('Il file non contiene una sheet valida')
        }
        HISTORY.push_state()
        CV.sheet.value = { ...parsed, id: current.id }
        INTERACTIONS.set_coordinates()
      } catch (err) {
        console.error('Upload fallito:', err)
      }
    }

    buttons = [
      {
        label: 'Copia',
        icon: 'bi bi-copy',
        action: this.copy,
        attributes: {"data-feedback": ""},
        className: "btn btn-dark"
      },
      {
        label: 'Incolla',
        icon: 'bi bi-clipboard-data',
        action: this.paste,
        className: "btn btn-dark text-warning"
      },
      {
        label: 'Download',
        icon: 'bi bi-download',
        action: this.download,
        className: "btn btn-dark text-primary"
      },
      {
        label: 'Upload',
        icon: 'bi bi-upload',
        action: this.upload,
        className: "btn btn-dark text-info"
      }
    ]
  }
  
  // HISTORY: undo/redo a snapshot della sheet (deep clone JSON)
  const HISTORY = new class {
    undo_state = ref<Sheet[]>([])
    redo_state = ref<Sheet[]>([])
    max_states = 50
    // se true, il prossimo edit_focus non fa push (focus aperto dal codice, non dall'utente)
    skip_next_push = false

    // chiamato su focus di un campo editabile: salva lo stato PRIMA della modifica
    edit_focus = () => {
      if (this.skip_next_push) {
        this.skip_next_push = false
        return
      }
      this.push_state()
    }

    // salva lo stato corrente prima di una mutazione (svuota la redo stack)
    push_state = () => {
      if (!CV.sheet.value) return
      const snapshot = JSON.stringify(CV.sheet.value)
      // salta se lo stato è identico all'ultimo snapshot (mutazioni no-op)
      const top = this.undo_state.value[this.undo_state.value.length - 1]
      if (top && JSON.stringify(top) === snapshot) return
      this.undo_state.value.push(JSON.parse(snapshot))
      if (this.undo_state.value.length > this.max_states) this.undo_state.value.shift()
      this.redo_state.value = []
    }

    can_undo = computed(() => this.undo_state.value.length > 0)
    can_redo = computed(() => this.redo_state.value.length > 0)

    undo_execute = () => {
      const current = CV.sheet.value
      const prev = this.undo_state.value.pop()
      if (!current || !prev) return
      this.redo_state.value.push(JSON.parse(JSON.stringify(current)))
      CV.sheet.value = prev
      INTERACTIONS.set_coordinates()
    }

    redo_execute = () => {
      const current = CV.sheet.value
      const next = this.redo_state.value.pop()
      if (!current || !next) return
      this.undo_state.value.push(JSON.parse(JSON.stringify(current)))
      CV.sheet.value = next
      INTERACTIONS.set_coordinates()
    }
  }

  return { CV, INTERACTIONS, SHARE, HISTORY }
})
