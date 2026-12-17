import type { Sheet, SheetNode } from '~~/server/lib/sheet-models.ts'
import type { Editor } from '@tiptap/core'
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

    // id DOM effimeri: mai serializzati nella sheet (WeakMap → niente JSON, niente validazione)
    private node_ids = new WeakMap<object, string>()
    node_id = (node: object): string => {
      let id = this.node_ids.get(node)
      if (!id) {
        id = crypto.randomUUID()
        this.node_ids.set(node, id)
      }
      return id
    }

    // nodo vuoto della gerarchia sheet (py-2 di default, i paragrafi passano '')
    empty_node = (className = 'py-2'): SheetNode => {
      return { className, sections: [] }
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
    // gerarchia: riga > colonna > paragrafo
    build_row = (columns: string[]) => {
      const row = this.empty_node()
      row.className = 'row py-2'

      let firstParagraph: SheetNode | null = null
      columns.forEach((colClass) => {
        const column = this.empty_node()
        column.className = `${colClass} py-2`

        const paragraph = this.empty_node('')
        paragraph.text = ''
        paragraph.icon = ''
        column.sections = [paragraph]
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

    add_section_bottom = (columns: string[]) => this.sheet_create_section(columns, this.sheet.value?.sections?.length ?? 0)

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
    // scrive `value` in `key` del nodo in coords (es. HTML del paragrafo da Tiptap)
    sheet_update = (coords: number[], key: 'className' | 'icon' | 'text', value: unknown) => {
      if (!coords.length) return console.error('Nessuna coordinata passata')

      // genitore = path senza l'ultimo indice (quello dell'elemento da aggiornare)
      const target = this.find_element(...coords.slice(0, -1))
      if (!target) return console.error("Livello gerarchico non trovato");

      const index = coords[coords.length - 1]!
      const element = target.sections[index]
      if (!element) return console.error('Elemento non trovato:', coords)
      if (element[key] === value) return // niente cambiamento: niente snapshot
      (element[key] as any) = value
    }

    // porta il focus nel paragrafo (fine del contenuto) usando data-pid:
    // con Tiptap il contenteditable è il .ProseMirror dentro il wrapper
    focus_paragraph = (node: SheetNode | null | undefined) => {
      if (!node) return console.error("nodo non trovato");
      const wrapper = document.querySelector<HTMLElement>(`[data-pid="${this.node_id(node)}"]`)
      const el = wrapper?.querySelector<HTMLElement>('[contenteditable="true"]') ?? wrapper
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
  }


  // INTERACTIONS: selezione elemento, doppio click, modale proporzioni
  interface ToolButton {
    label: string
    icon: string
    className?: string
    action: (editor: Editor | null) => void
    active?: (editor: Editor) => boolean
    requires_editor?: boolean // false se il pulsante non serve un editor Tiptap attivo
  }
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

    // proporzione scelta nella modale: risolve label → classi colonna
    // e accoda una nuova sezione in fondo al documento
    on_proportion = (label: string) => {
      const columns = this.column_proportions[label as keyof typeof this.column_proportions]
      if (!columns) return console.error('Proporzione sconosciuta:', label)
      CV.add_section_bottom(columns)
    }

    // EDITOR: istanza Tiptap attiva (focus su un paragrafo) per i comandi della bottombar
    active_editor = shallowRef<Editor | null>(null) // shallowRef: ref() unwraperebbe la classe Editor
    private tracked_editors = new WeakSet<Editor>()
    editor_state = ref(0) // transazioni editor → ricalcolo is_active dei pulsanti

    // impostato dall'emit focus di TiptapEditor: attiva l'editor e gli aggancia il listener
    set_active_editor = (editor: Editor) => {
      this.active_editor.value = editor.isDestroyed ? null : editor
      if (editor.isDestroyed || this.tracked_editors.has(editor)) return
      this.tracked_editors.add(editor)
      editor.on('transaction', () => { this.editor_state.value++ })
    }

    private tool_buttons: Record<string, ToolButton[]> = {
      // rimuove il nodo selezionato (livello paragrafo)
      'Paragrafo': [
        { label: 'Rimuovi paragrafo', icon: 'bi-trash', requires_editor: false, className: 'btn-outline-danger',
          action: () => { const c = this.node_coordinates.value; if (c.length === 3) CV.sheet_delete(...c) } 
        },
      ],

      'Titoli, bi-type-h1':[
        { label: 'Titolo 1', icon: 'bi-type-h1', action: (e) => e?.chain().focus().toggleHeading({ level: 1 }).run(), active: (e) => e.isActive('heading', { level: 1 }) },
        { label: 'Titolo 2', icon: 'bi-type-h2', action: (e) => e?.chain().focus().toggleHeading({ level: 2 }).run(), active: (e) => e.isActive('heading', { level: 2 }) },
        { label: 'Titolo 3', icon: 'bi-type-h3', action: (e) => e?.chain().focus().toggleHeading({ level: 3 }).run(), active: (e) => e.isActive('heading', { level: 3 }) },
        { label: 'Titolo 4', icon: 'bi-type-h4', action: (e) => e?.chain().focus().toggleHeading({ level: 4 }).run(), active: (e) => e.isActive('heading', { level: 4 }) },
      ],

      'Formattazione, bi-type-bold':[
        { label: 'Grassetto', icon: 'bi-type-bold', action: (e) => e?.chain().focus().toggleBold().run(), active: (e) => e.isActive('bold') },
        { label: 'Corsivo', icon: 'bi-type-italic', action: (e) => e?.chain().focus().toggleItalic().run(), active: (e) => e.isActive('italic') },
        { label: 'Barrato', icon: 'bi-type-strikethrough', action: (e) => e?.chain().focus().toggleStrike().run(), active: (e) => e.isActive('strike') },
      ],

      'Elenchi, bi-list-ul':[
        { label: 'Puntato', icon: 'bi-list-ul', action: (e) => e?.chain().focus().toggleBulletList().run(), active: (e) => e.isActive('bulletList') },
        { label: 'Numerato', icon: 'bi-list-ol', action: (e) => e?.chain().focus().toggleOrderedList().run(), active: (e) => e.isActive('orderedList') },
      ],
    }

    // esegue l'action di un tool button con l'editor attivo (tipi grezzi, niente proxy)
    run_tool_button = (b: ToolButton) => b.action(this.active_editor.value)

    // raggruppa i pulsanti per chiave 'Label, icon', calcolando is_active
    // sul editor attivo (editor_state forza il ricalcolo a ogni transazione)
    grouped_tool_buttons = computed(() => {
      const e = this.active_editor.value
      void this.editor_state.value
      return Object.entries(this.tool_buttons).map(([key, buttons]) => {
        const [label = '', icon = ''] = key.split(', ')
        return {
          label,
          icon,
          buttons: buttons.map(b => ({ ...b, is_active: !!e && !!b.active?.(e) })),
        }
      })
    })

    // flag: durante i click simulati close_dropdowns non deve riattivarsi
    // (i toggle cliccati sparerebbero il dropdown appena aperto)
    private closing_dropdowns = false

    // chiude i dropdown aperti simulando un click sul loro toggle:
    // Bootstrap gestisce così classi, aria-expanded e stato interno.
    // il click è differito (setTimeout): prima Bootstrap apre il nuovo dropdown,
    // poi i vecchi toggle vengono cliccati e si chiudono
    close_dropdowns(e: Event) {
      if (this.closing_dropdowns) return
      const current = (e.target as HTMLElement).closest('.dropdown')
      const toggles = [...document.querySelectorAll<HTMLElement>('.dropdown-menu.show')]
        .filter(menu => menu.closest('.dropdown') !== current)
        .map(menu => menu.closest('.dropdown')?.querySelector<HTMLElement>('.dropdown-toggle'))
        .filter((t): t is HTMLElement => !!t)
      setTimeout(() => {
        this.closing_dropdowns = true
        toggles.forEach(t => t.click())
        this.closing_dropdowns = false
      })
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
        CV.sheet.value = { ...parsed, id: current.id, title: current.title }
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
