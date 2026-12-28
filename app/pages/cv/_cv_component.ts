import type { Sheet, SheetNode } from '~~/server/lib/sheet-models.ts'
import type { Editor } from '@tiptap/core'
import { ui_addCopyFeedback, ui_copy, ui_download, ui_paste, ui_upload } from '~~/tools/feedbacksUI'
import { toast } from '~~/tools/feedbacksUI'

// store della pagina CV: un'unica istanza con 3 aree di responsabilità
// CV = operazioni sul foglio, SELECTION = elemento selezionato, EDITOR = editor/bottombar, SHARE = copia/incolla
export const useCvComponent = defineStore('cv-component', () => {
  const route = useRoute()

  // CV: fetch della sheet e operazioni sui nodi della gerarchia
  const CV = new class {
    // READ
    id = ref(route.params.id as string)
    sheet = ref<Sheet | null>(null)

    // carica la sheet: $fetch invece di useFetch perché lo store può essere
    // istanziato dopo il mount (useFetch è riservato all'setup dei componenti)
    sheet_load = async () => {
      if (this.sheet.value) return
      this.sheet.value = await $fetch<Sheet>(`/api/sheets/${this.id.value}`)
    }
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
    // toRaw: il template passa la proxy reactiva, i metodi l'oggetto raw —
    // senza toRaw sarebbero due chiavi diverse e data-pid non combacerebbe
    private node_ids = new WeakMap<object, string>()
    node_id = (node: object): string => {
      const key = toRaw(node)
      let id = this.node_ids.get(key)
      if (!id) {
        id = crypto.randomUUID()
        this.node_ids.set(key, id)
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

        const paragraph = this.empty_node('text-start')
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


  interface ButtonsGroup {
    label: string
    icon: string
    type: 'select' | 'group' | 'buttons'
    requires_paragraph?: boolean // true = mostrato solo con un paragrafo selezionato (coords.length === 3)
    is_selected?: boolean   // rendering: un'opzione del gruppo è attiva
    selected_icon?: string  // rendering: icona + className del primo bottone attivo
    selected_class?: string // rendering: className del primo bottone attivo (es. text-bg-*)
    buttons: {
      label: string
      icon: string
      className?: string
      action: (editor: Editor | null, node: SheetNode | undefined) => void
      active?: (editor: Editor | null, node: SheetNode | undefined) => boolean
      is_active?: boolean   // rendering: il bottone è attivo nel contesto corrente
      run?: () => void      // rendering: esegue action con editor e nodo già risolti
    }[]
  }

  // tipi di nodo su cui TextAlign è attivo (stessa lista di TiptapEditor.vue)
  const TEXT_ALIGN_TYPES = ['heading', 'paragraph', 'bulletList', 'orderedList', 'listItem']
  const text_align_active = (e: Editor | null, align: string) =>
    !!e && TEXT_ALIGN_TYPES.some(t => e.isActive(t, { textAlign: align }))

  // SELECTION: coordinata, nodo selezionato e bottoni che agiscono su di esso
  const SELECTION = new class {
    // coords dell'elemento selezionato
    coordinates = ref<number[]>([])
    coordinates_set = (params?: number[]) => {
      this.coordinates.value = params?.length ? params : []
    }

    // true se le coords corrispondono all'elemento selezionato (target_node)
    is_target = (...coords: number[]) => {
      const current = this.coordinates.value
      return coords.length === current.length && coords.every((c, i) => c === current[i])
    }

    // nodo selezionato dall'utente (riferimento live: le modifiche al template scrivono sui dati)
    target_node = computed(() => {
      return CV.find_element(...this.coordinates.value)
    })
    // classi CSS del nodo selezionato: computed → i bottoni si aggiornano
    // a ogni modifica di className (colore, formati, ...)
    target_classes = computed(() =>
      new Set((this.target_node.value?.className ?? '').split(/\s+/).filter(Boolean))
    )

    

    // proporzioni delle colonne: nome → classi bootstrap delle colonne
    readonly proportions = {
      'Singola': ['col-12'],
      'Doppia': ['col-sm-6', 'col-sm-6'],
      'Tripla': ['col-sm-4', 'col-sm-4', 'col-sm-4'],
      'Aside sinistra': ['col-sm-4', 'col-sm-8'],
      'Aside destra': ['col-sm-8', 'col-sm-4'],
      'Aside laterali': ['col-sm-3', 'col-sm-6', 'col-sm-3'],
    }
    // proporzione scelta nella modale: risolve label → classi colonna
    // e accoda una nuova sezione in fondo al documento
    proportion_get = (label: string) => {
      const columns = this.proportions[label as keyof typeof this.proportions]
      if (!columns) return console.error('Proporzione sconosciuta:', label)
      CV.add_section_bottom(columns)
    }


    // COLORI
    // colori di sfondo applicabili al nodo selezionato (classi text-bg-* di Bootstrap)
    readonly colors: [label: string, className: string][] = [
      ['Nessuno', ''],
      ['Chiaro', 'text-bg-light'],
      ['Info', 'text-bg-info'],
      ['Giallo', 'text-bg-warning'],
      ['Blu', 'text-bg-primary'],
      ['Grigio', 'text-bg-secondary'],
      ['Rosso', 'text-bg-danger'],
      ['Scuro', 'text-bg-dark'],
    ]

    // classe text-bg-* corrente sul nodo selezionato ('' se nessuna)
    target_color = () =>
      [...this.target_classes.value].find(c => c.startsWith('text-bg-')) ?? ''

    // sostituisce le classi text-bg-* del nodo selezionato con `bg` ('' = rimuove)
    target_color_set = (bg: string) => {
      const node = this.target_node.value
      if (!this.coordinates.value.length || !node) return console.error('Nessun nodo selezionato')

      HISTORY.push_state()
      const classes = (node.className ?? '').split(/\s+/).filter(c => c && !c.startsWith('text-bg-'))
      if (bg) classes.push(bg)
      CV.sheet_update(this.coordinates.value, 'className', classes.join(' '))
    }

    // toggle di una classe CSS singola sul nodo selezionato (es. shadow, text-shadow)
    class_toggle = (cls: string) => {
      const node = this.target_node.value
      if (!this.coordinates.value.length || !node) return console.error('Nessun nodo selezionato')

      HISTORY.push_state()
      const classes = (node.className ?? '').split(/\s+/).filter(Boolean)
      const i = classes.indexOf(cls)
      if (i >= 0) classes.splice(i, 1)
      else classes.push(cls)
      CV.sheet_update(this.coordinates.value, 'className', classes.join(' '))
    }

    // CLASSI DI ALLINEAMENTO/testo: text-start, text-center, text-end, text-justify
    // sono esclusive: ne resta al massimo una (click sulla attiva → torna default)
    private align_classes = ['text-start', 'text-center', 'text-end', 'text-justify']
    text_align_set = (align: string) => {
      const node = this.target_node.value
      if (!this.coordinates.value.length || !node) return console.error('Nessun nodo selezionato')

      HISTORY.push_state()
      const classes = (node.className ?? '').split(/\s+/)
        .filter(c => c && !this.align_classes.includes(c))
      if (!this.target_classes.value.has(align)) classes.push(align)
      CV.sheet_update(this.coordinates.value, 'className', classes.join(' '))
    }
    class_has = (cls: string) => this.target_classes.value.has(cls)

    close_dropdown(e:Event){
      const dropdown_menu = (e.target as HTMLElement).closest('.dropdown-menu');      
      dropdown_menu?.classList.remove('show')
    }
  }


  // EDITOR: editor Tiptap attivo, bottoni di formattazione e UI della pagina
  const EDITOR = new class {
    // istanza Tiptap attiva (focus su un paragrafo) per i comandi della bottombar
    private tracked_editors = new WeakSet<Editor>()
    editor_state = ref(0) // transazioni editor → ricalcolo is_active dei pulsanti
    
    // impostato dall'emit focus di TiptapEditor: attiva l'editor e gli aggancia il listener
    active_editor = shallowRef<Editor | null>(null) // shallowRef: ref() unwraperebbe la classe Editor
    active_editor_set = (editor: Editor) => {
      this.active_editor.value = editor.isDestroyed ? null : editor
      if (editor.isDestroyed || this.tracked_editors.has(editor)) return
      this.tracked_editors.add(editor)
      editor.on('transaction', () => { this.editor_state.value++ })
    }


    // pulsanti della bottombar: quelli con requires_paragraph compaiono solo
    // quando è selezionato un paragrafo (coords.length === 3)
    editor_buttons: ButtonsGroup[] = [
      // ELEMENTI SINGOLI
      {
        label: 'Elemento', icon: 'bi-trash', type:'buttons',
        buttons: [
          // nasconde la toolbar dell'editor
          { label: 'Nascondi toolbar', icon: 'bi-chevron-down',className: 'btn-outline-light',
            action: () => {
              SELECTION.coordinates.value = [] // svuota la selezione
              this.active_editor.value?.commands.blur() // rimuove focus 
            }
          },
          // rimuove il nodo selezionato (qualunque livello: riga, colonna, paragrafo)
          { label: 'Rimuovi elemento', icon: 'bi-trash',className: 'btn-outline-danger',
            action: () => { const c = SELECTION.coordinates.value; if (c.length) CV.sheet_delete(...c) }
          },
        ],
      },
      // COLORI
      { label: 'Colori', icon: 'bi-palette', type:'select',
        buttons: SELECTION.colors.map(([label, bg]) => ({
          label, icon: 'bi-palette', className: bg,
          action: () => SELECTION.target_color_set(bg),
          active: () => SELECTION.target_color() === bg,
        })),
      },
      // TITOLI
      {
        label: 'Titoli', icon: 'bi-type', type:'select', requires_paragraph: true,
        buttons: [
          { label: 'Titolo 1', icon: 'bi-type-h1', action: (e) => e?.chain().focus().toggleHeading({ level: 1 }).run(), active: (e) => !!e && e.isActive('heading', { level: 1 }) },
          { label: 'Titolo 2', icon: 'bi-type-h2', action: (e) => e?.chain().focus().toggleHeading({ level: 2 }).run(), active: (e) => !!e && e.isActive('heading', { level: 2 }) },
          { label: 'Titolo 3', icon: 'bi-type-h3', action: (e) => e?.chain().focus().toggleHeading({ level: 3 }).run(), active: (e) => !!e && e.isActive('heading', { level: 3 }) },
          { label: 'Titolo 4', icon: 'bi-type-h4', action: (e) => e?.chain().focus().toggleHeading({ level: 4 }).run(), active: (e) => !!e && e.isActive('heading', { level: 4 }) },
          { label: 'Titolo 5', icon: 'bi-type-h5', action: (e) => e?.chain().focus().toggleHeading({ level: 5 }).run(), active: (e) => !!e && e.isActive('heading', { level: 5 }) },
          { label: 'Titolo 6', icon: 'bi-type-h6', action: (e) => e?.chain().focus().toggleHeading({ level: 6 }).run(), active: (e) => !!e && e.isActive('heading', { level: 6 }) },
          { label: 'Testo', icon: 'bi-type', action: (e) => e?.chain().focus().setParagraph().run(), active: (e) => !!e && e.isActive('paragraph') },
        ],
      },
      // FORMATTAZIONE
      { label: 'Formattazione elemento', icon: 'bi-card-heading', type:'select',
        buttons: [
          { label: 'Ombra', icon: 'bi-layers', 
            action: () => SELECTION.class_toggle('shadow'), 
            active: () => SELECTION.class_has('shadow') 
          },
          { label: 'Tondo', icon: 'bi-circle',
            action: () => {
              if (SELECTION.class_has('rounded')) {
                SELECTION.class_toggle('rounded');
              }
              SELECTION.class_toggle('rounded-circle');
            }, 
            active: () => SELECTION.class_has('rounded-circle') 
          },
          { label: 'Angoli arrotondati', icon: 'bi-square-fill',
            action: () =>{
              if (SELECTION.class_has('rounded-circle')) {
                SELECTION.class_toggle('rounded-circle');
              }
              SELECTION.class_toggle('rounded');
            }, 
            active: () => SELECTION.class_has('rounded') },
          { label: 'Opaco', icon: 'bi-circle-half',
            action: () => SELECTION.class_toggle('opacity-75'), 
            active: () => SELECTION.class_has('opacity-75') 
          },
        ],
      },
      { label: 'Formattazione testo', icon: 'bi-fonts', type:'group', requires_paragraph: true,
        buttons: [
          { label: 'Grassetto', icon: 'bi-type-bold', action: (e) => e?.chain().focus().toggleBold().run(), active: (e) => !!e && e.isActive('bold') },
          { label: 'Corsivo', icon: 'bi-type-italic', action: (e) => e?.chain().focus().toggleItalic().run(), active: (e) => !!e && e.isActive('italic') },
          { label: 'Barrato', icon: 'bi-type-strikethrough', action: (e) => e?.chain().focus().toggleStrike().run(), active: (e) => !!e && e.isActive('strike') },
          { label: 'Sottolineato', icon: 'bi-type-underline', action: (e) => e?.chain().focus().toggleUnderline().run(), active: (e) => !!e && e.isActive('underline') },
          { label: 'Monospazio', icon: 'bi-fonts', className:'btn-dark font-monospace', 
            action: (e) => e?.chain().focus().toggleMark('monospace').run(), 
            active: (e) => !!e && e.isActive('monospace') 
          },
          { label: 'Piccolo', icon: 'bi-alphabet small',
            action: (e) => e?.chain().focus().toggleMark('small').run(),
            active: (e) => !!e && e.isActive('small') 
          },
          { label: 'Capolettera', icon: 'bi-alphabet lead',
            action: (e) => e?.chain().focus().toggleLead().run(),
            active: (e) => !!e && e.isActive({ lead: true }) 
          },
          { label: 'Ombra testo', icon: 'bi-shadows',
            action: (e) => e?.chain().focus().toggleMark('textShadow').run(),
            active: (e) => !!e && e.isActive('textShadow') 
          },
        ],
      },
      // Elenchi
      { label: 'Elenchi', icon: 'bi-list-ul', type:'group', requires_paragraph: true,
        buttons: [
          { label: 'Puntato', icon: 'bi-list-ul', action: (e) => e?.chain().focus().toggleBulletList().run(), active: (e) => !!e && e.isActive('bulletList') },
          { label: 'Numerato', icon: 'bi-list-ol', action: (e) => e?.chain().focus().toggleOrderedList().run(), active: (e) => !!e && e.isActive('orderedList') },
        ],
      },
      // Allineamento
      { label: 'Allineamento', icon: 'bi-text-left', type:'select', requires_paragraph: true,
        buttons: [
          { label: 'Allineato a sinistra', icon: 'bi-text-left',
            action: (e) => e?.chain().focus().toggleTextAlign('left').run(),
            active: (e) => text_align_active(e, 'left')
          },
          { label: 'Allineato al centro', icon: 'bi-text-center',
            action: (e) => e?.chain().focus().toggleTextAlign('center').run(),
            active: (e) => text_align_active(e, 'center')
          },
          { label: 'Allineato a destra', icon: 'bi-text-right',
            action: (e) => e?.chain().focus().toggleTextAlign('right').run(),
            active: (e) => text_align_active(e, 'right')
          },
          { label: 'Giustificato', icon: 'bi-justify',
            action: (e) => e?.chain().focus().toggleTextAlign('justify').run(),
            active: (e) => text_align_active(e, 'justify')
          },
        ],
      },
    ]

    // TUTTI i pulsanti della bottombar, risolti per il rendering:
    // is_active sui bottoni, is_selected/selected_icon/selected_class sul gruppo.
    // i gruppi con requires_paragraph compaiono solo se è selezionato un paragrafo
    tool_buttons = computed<ButtonsGroup[]>(() => {
      const e = this.active_editor.value
      const node = SELECTION.target_node.value
      void this.editor_state.value
      const is_paragraph = SELECTION.coordinates.value.length === 3
      const groups = this.editor_buttons.filter(g => !g.requires_paragraph || is_paragraph)
      
      return groups.map(group => {
        const buttons = group.buttons.map(b => ({
          ...b,
          is_active: !!b.active?.(e, node),
          run: () => b.action(e, node),
        }))
        const active = buttons.find(b => b.is_active)
        return {
          ...group,
          buttons,
          is_selected: group.type==='group' ? !!active : false,
          selected_icon: active ? active.icon : group.icon,
          // className del bottone attivo (es. text-bg-*) → sfondo del toggle
          selected_class: active?.className,
        }
      })
    })

    // flag: durante i click simulati dropdown_close non deve riattivarsi
    // (i toggle cliccati sparerebbero il dropdown appena aperto)
    private dropdown_state = false

    // chiude i dropdown aperti simulando un click sul loro toggle:
    // Bootstrap gestisce così classi, aria-expanded e stato interno.
    // il click è differito (setTimeout): prima Bootstrap apre il nuovo dropdown,
    // poi i vecchi toggle vengono cliccati e si chiudono
    dropdown_close(e: Event) {
      if (this.dropdown_state) return
      const current = (e.target as HTMLElement).closest('.dropdown')
      const toggles = [...document.querySelectorAll<HTMLElement>('.dropdown-menu.show')]
        .filter(menu => menu.closest('.dropdown') !== current)
        .map(menu => menu.closest('.dropdown')?.querySelector<HTMLElement>('.dropdown-toggle'))
        .filter((t): t is HTMLElement => !!t)
      setTimeout(() => {
        this.dropdown_state = true
        toggles.forEach(t => t.click())
        this.dropdown_state = false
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
        SELECTION.coordinates_set()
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
        SELECTION.coordinates_set()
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
      },
      {
        label: 'Stampa',
        icon: 'bi bi-printer',
        action: () => window.print(),
        className: "btn btn-dark text-light"
      },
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
      SELECTION.coordinates_set()
    }

    redo_execute = () => {
      const current = CV.sheet.value
      const next = this.redo_state.value.pop()
      if (!current || !next) return
      this.undo_state.value.push(JSON.parse(JSON.stringify(current)))
      CV.sheet.value = next
      SELECTION.coordinates_set()
    }
  }

  return { CV, SELECTION, EDITOR, SHARE, HISTORY }
})
