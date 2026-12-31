import type { Sheet, SheetNode } from '~~/server/lib/sheet-models.ts'
import type { Editor } from '@tiptap/core'
import { ui_copy, ui_download, ui_paste, ui_upload } from '~~/tools/feedbacksUI'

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


  interface ButtonsGroup {
    label: string
    icon: string
    type: 'select' | 'group' | 'buttons'
    requires_paragraph?: boolean // true = mostrato solo con un paragrafo selezionato
    is_selected?: boolean    // rendering: un'opzione del gruppo è attiva
    selected_icons?: string[] // rendering: icone del toggle (bottone attivo o default del gruppo)
    selected_class?: string  // rendering: className del primo bottone attivo (es. text-bg-*)
    buttons: {
      label: string
      icons: string[]
      className?: string
      action?: (editor: Editor | null, node: SheetNode | undefined) => void
      active?: (editor: Editor | null, node: SheetNode | undefined) => boolean
      is_active?: boolean   // rendering: il bottone è attivo nel contesto corrente
      run?: () => void      // rendering: esegue action con editor e nodo già risolti
      modal_attributes?: Record<string, string> // attributi per aprire un modal
    }[]
  }

  interface BoxClass {
    color: string
    weight: number
    directions: {key: string, value: boolean, label: string}[]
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
      { label: 'Elemento', icon: 'bi-trash', type:'buttons',
        buttons: [
          // nasconde la toolbar dell'editor
          { label: 'Nascondi toolbar', icons: ['bi-chevron-down'], className: 'btn-outline-light',
            action: () => {
              SELECTION.coordinates.value = [] // svuota la selezione
              this.active_editor.value?.commands.blur() // rimuove focus 
            }
          },
          // rimuove il nodo selezionato (qualunque livello: riga, colonna, paragrafo)
          { label: 'Rimuovi elemento', icons: ['bi-trash'], className: 'btn-outline-danger',
            action: () => { const c = SELECTION.coordinates.value; if (c.length) CV.sheet_delete(...c) }
          },
          // gestione bordi
          { label: 'Bordi', icons: ['bi-border'], className: 'btn-outline-light',
            modal_attributes: { 'data-bs-toggle': 'modal', 'data-bs-target': '#box-modal' },
            action: () => this.box_state.value = {key:'border', label:'Bordi'}
          },
          // gestione padding
          { label: 'Rientro', icons: ['bi-app fs-3', 'bi-fullscreen-exit small'], className: 'btn-outline-light',
            modal_attributes: { 'data-bs-toggle': 'modal', 'data-bs-target': '#box-modal' },
            action: () => this.box_state.value = {key:'padding', label:'Rientro'}
          },
          // gestione margini
          { label: 'Margini', icons: ['bi-arrows-move fs-3', 'bi-app small'], className: 'btn-outline-light',
            modal_attributes: { 'data-bs-toggle': 'modal', 'data-bs-target': '#box-modal' },
            action: () => this.box_state.value = {key:'margin', label:'Margini'}
          },
        ],
      },
      // COLORI
      { label: 'Colori', icon: 'bi-palette', type:'select',
        buttons: SELECTION.colors.map(([label, bg]) => ({
          label, icons: ['bi-palette'], className: bg,
          action: () => SELECTION.target_color_set(bg),
          active: () => SELECTION.target_color() === bg,
        })),
      },
      // TITOLI
      { label: 'Titoli', icon: 'bi-type', type:'select', requires_paragraph: true,
        buttons: [
          { label: 'Titolo 1', icons: ['bi-type-h1'], action: (e) => e?.chain().focus().toggleHeading({ level: 1 }).run(), active: (e) => !!e && e.isActive('heading', { level: 1 }) },
          { label: 'Titolo 2', icons: ['bi-type-h2'], action: (e) => e?.chain().focus().toggleHeading({ level: 2 }).run(), active: (e) => !!e && e.isActive('heading', { level: 2 }) },
          { label: 'Titolo 3', icons: ['bi-type-h3'], action: (e) => e?.chain().focus().toggleHeading({ level: 3 }).run(), active: (e) => !!e && e.isActive('heading', { level: 3 }) },
          { label: 'Titolo 4', icons: ['bi-type-h4'], action: (e) => e?.chain().focus().toggleHeading({ level: 4 }).run(), active: (e) => !!e && e.isActive('heading', { level: 4 }) },
          { label: 'Titolo 5', icons: ['bi-type-h5'], action: (e) => e?.chain().focus().toggleHeading({ level: 5 }).run(), active: (e) => !!e && e.isActive('heading', { level: 5 }) },
          { label: 'Titolo 6', icons: ['bi-type-h6'], action: (e) => e?.chain().focus().toggleHeading({ level: 6 }).run(), active: (e) => !!e && e.isActive('heading', { level: 6 }) },
          { label: 'Testo', icons: ['bi-type'], action: (e) => e?.chain().focus().setParagraph().run(), active: (e) => !!e && e.isActive('paragraph') },
        ],
      },
      // FORMATTAZIONE
      { label: 'Formattazione elemento', icon: 'bi-card-heading', type:'group',
        buttons: [
          { label: 'Ombra', icons: ['bi-back'], 
            action: () => SELECTION.class_toggle('shadow'), 
            active: () => SELECTION.class_has('shadow') 
          },
          { label: 'Tondo', icons: ['bi-circle'],
            action: () => {
              if (SELECTION.class_has('rounded')) {
                SELECTION.class_toggle('rounded');
              }
              SELECTION.class_toggle('rounded-circle');
            }, 
            active: () => SELECTION.class_has('rounded-circle') 
          },
          { label: 'Angoli arrotondati', icons: ['bi-app'],
            action: () =>{
              if (SELECTION.class_has('rounded-circle')) {
                SELECTION.class_toggle('rounded-circle');
              }
              SELECTION.class_toggle('rounded');
            }, 
            active: () => SELECTION.class_has('rounded') },
          { label: 'Opaco', icons: ['bi-transparency'],
            action: () => SELECTION.class_toggle('opacity-75'), 
            active: () => SELECTION.class_has('opacity-75') 
          },
        ],
      },
      { label: 'Formattazione testo', icon: 'bi-fonts', type:'group', requires_paragraph: true,
        buttons: [
          { label: 'Grassetto', icons: ['bi-type-bold'], action: (e) => e?.chain().focus().toggleBold().run(), active: (e) => !!e && e.isActive('bold') },
          { label: 'Corsivo', icons: ['bi-type-italic'], action: (e) => e?.chain().focus().toggleItalic().run(), active: (e) => !!e && e.isActive('italic') },
          { label: 'Barrato', icons: ['bi-type-strikethrough'], action: (e) => e?.chain().focus().toggleStrike().run(), active: (e) => !!e && e.isActive('strike') },
          { label: 'Sottolineato', icons: ['bi-type-underline'], action: (e) => e?.chain().focus().toggleUnderline().run(), active: (e) => !!e && e.isActive('underline') },
          { label: 'Monospazio', icons: ['bi-fonts'], className:'btn-dark font-monospace', 
            action: (e) => e?.chain().focus().toggleMark('monospace').run(), 
            active: (e) => !!e && e.isActive('monospace') 
          },
          { label: 'Piccolo', icons: ['bi-alphabet small'],
            action: (e) => e?.chain().focus().toggleMark('small').run(),
            active: (e) => !!e && e.isActive('small') 
          },
          { label: 'Capolettera', icons: ['bi-alphabet lead'],
            action: (e) => e?.chain().focus().toggleLead().run(),
            active: (e) => !!e && e.isActive({ lead: true }) 
          },
          { label: 'Ombra testo', icons: ['bi-shadows'],
            action: (e) => e?.chain().focus().toggleMark('textShadow').run(),
            active: (e) => !!e && e.isActive('textShadow') 
          },
          // icone bootstrap: apre la modale #icons-modal (inserimento inline nel testo)
          { label: 'Agg. Icona', icons: ['bi-emoji-wink'], className: 'btn-dark',
            modal_attributes: { 'data-bs-toggle': 'modal', 'data-bs-target': '#icons-modal' },
          },
          // immagini: apre la modale #image-modal (blocco o inline)
          { label: 'Agg. Immagine', icons: ['bi-image-alt'], className: 'btn-dark',
            modal_attributes: { 'data-bs-toggle': 'modal', 'data-bs-target': '#image-modal' },
          },
        ],
      },
      // Elenchi
      { label: 'Elenchi', icon: 'bi-list-ul', type:'select', requires_paragraph: true,
        buttons: [
          { label: 'Puntato', icons: ['bi-list-ul'], 
            action: (e) => e?.chain().focus().toggleBulletList().run(), 
            active: (e) => !!e && e.isActive('bulletList') 
          },
          { label: 'Numerato', icons: ['bi-list-ol'], 
            action: (e) => e?.chain().focus().toggleOrderedList().run(), 
            active: (e) => !!e && e.isActive('orderedList') 
          },
        ],
      },
      // Allineamento
      { label: 'Allineamento', icon: 'bi-text-left', type:'select', requires_paragraph: true,
        buttons: [
          { label: 'Allineato a sinistra', icons: ['bi-text-left'],
            action: (e) => e?.chain().focus().toggleTextAlign('left').run(),
            active: (e) => text_align_active(e, 'left')
          },
          { label: 'Allineato al centro', icons: ['bi-text-center'],
            action: (e) => e?.chain().focus().toggleTextAlign('center').run(),
            active: (e) => text_align_active(e, 'center')
          },
          { label: 'Allineato a destra', icons: ['bi-text-right'],
            action: (e) => e?.chain().focus().toggleTextAlign('right').run(),
            active: (e) => text_align_active(e, 'right')
          },
          { label: 'Giustificato', icons: ['bi-justify'],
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
          run: () => b.action?.(e, node),
        }))
        const active = buttons.find(b => b.is_active)
        return {
          ...group,
          buttons,
          is_selected: group.type==='group' ? !!active : false,
          // icone del toggle: quella del bottone attivo, altrimenti quelle default del gruppo
          selected_icons: active ? active.icons : [group.icon],
          // className del bottone attivo (es. text-bg-*) → sfondo del toggle
          selected_class: active?.className,
        }
      })
    })

    // chiude i dropdown aperti simulando un click sul loro toggle:
    private dropdown_state = false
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

    // BORDI, RIETRI E MARGINI
    // mostra in ui bordi, margini e rientri
    // FIX : il nome è appropriato?
    box_colors =[
      // {label:'Nessuno', className:''},
      {label:'primary', className:'text-bg-primary'},
      {label:'secondary', className:'text-bg-secondary'},
      {label:'success', className:'text-bg-success'},
      {label:'danger', className:'text-bg-danger'},
      {label:'warning', className:'text-bg-warning'},
      {label:'info', className:'text-bg-info'},
      {label:'light', className:'text-bg-light'},
      {label:'dark', className:'text-bg-dark'},
    ]

    box_state = ref({key:'', label:''})
    // mostra schematicamente le classi Bootstrap di bordo/margine/padding
    // del nodo selezionato: direzioni attive, spessore (weight) e colore (solo bordi)
    box = computed<BoxClass>(() => {
      const key = this.box_state.value.key
      const classes = [...SELECTION.target_classes.value]
      const sides = { top: false, right: false, bottom: false, left: false }
      let weight = 0
      let color = ''

      // lato Bootstrap → lati fisici del box (start/end = left/right in LTR)
      const SIDE_MAP: Record<string, (keyof typeof sides)[]> = {
        '': ['top','right','bottom','left'],
        t: ['top'], r: ['right'], b: ['bottom'], l: ['left'],
        x: ['left','right'], y: ['top','bottom'],
        s: ['left'], e: ['right'],
        top: ['top'], right: ['right'], bottom: ['bottom'], left: ['left'],
        start: ['left'], end: ['right'],
      }

      if (key === 'border') {
        for (const cls of classes) {
          // border, border-top, border-x, border-2 ... (border-0 disattiva il lato)
          const m = cls.match(/^border(?:-(top|right|bottom|left|x|y|start|end))?(?:-(0|[1-5]))?$/)
          if (m) {
            const w = m[2]
            if (m[1]) {
              // border-<lato>[-N]: abilita il lato; il suffisso -0 lo disattiva
              for (const side of SIDE_MAP[m[1]] ?? []) sides[side] = w !== '0'
              if (w && w !== '0') weight = Math.max(weight, +w)
              else if (!w) weight = Math.max(weight, 1)
            } else if (w) {
              // border-N / border-0: solo spessore, NON abilita i lati
              weight = w === '0' ? 0 : Math.max(weight, +w)
            } else {
              // 'border' da solo: tutti i lati
              for (const side of SIDE_MAP[''] ?? []) sides[side] = true
              weight = Math.max(weight, 1)
            }
          }
          // colore: border-primary, border-danger ...
          if (/^border-(primary|secondary|success|danger|warning|info|light|dark)$/.test(cls)) color = cls
        }
      } else if (key === 'margin' || key === 'padding') {
        // margin: m-3, mx-2, mt-n1, ms-auto ... / padding: p-3, px-2, pt-4, pe-1 ...
        const re = new RegExp(`^${key === 'margin' ? 'm' : 'p'}([trblxyse]?)(?:-(n?\\d+|auto))?$`)
        for (const cls of classes) {
          const m = cls.match(re)
          if (!m) continue
          const w = m[2]
          const zero = w === '0' || w === 'n0'
          for (const side of SIDE_MAP[m[1] ?? ''] ?? []) sides[side] = !zero
          if (w && !zero && w !== 'auto') weight = Math.max(weight, Math.abs(+w.replace('n', '-')))
        }
      }

      const values = Object.values(sides)
      const dir = (key: string, value: boolean, label: string) => ({ key, value, label })
      return {
        color,
        weight,
        directions: [
          dir('none',  !values.some(Boolean),              'Nessuna'),
          dir('left',  sides.left,                        'Sinistra'),
          dir('top',   sides.top,                         'Sopra'),
          dir('right', sides.right,                       'Destra'),
          dir('bottom',sides.bottom,                      'Sotto'),
          dir('all',   values.every(Boolean) && key !== '', 'Tutte'),
        ],
      }
    })

    // regex delle classi della famiglia attiva: per rimuoverle tutte prima di riscrivere
    private box_family: Record<string, RegExp> = {
      border: /^border/,
      margin: /^m[trblxyse]?-(n?\d+|auto)$/,
      padding: /^p[trblxyse]?-(n?\d+)$/,
    }

    // genera le classi Bootstrap per lo stato corrente della modale
    private box_classes = (directions: Record<string, boolean>, weight: number, color = ''): string[] => {
      const key = this.box_state.value.key
      const active = (['top', 'right', 'bottom', 'left'] as const).filter(d => directions[d])
      if (!active.length) return []

      // classi verbose per lato: niente 'border'/'m-3'/'p-1' combinati,
      // sempre una classe per direzione (border-top, mt-1, ms-1, ps-1 ...)
      if (key === 'border') {
        // Bootstrap 5 usa lati logici per i bordi: start/end, non left/right
        const side: Record<string, string> = { top: 'top', right: 'end', bottom: 'bottom', left: 'start' }
        const classes = active.map(d => `border-${side[d]}`)
        if (weight === 0) classes.push('border-0')
        else if (weight > 1) classes.push(`border-${weight}`)
        if (color) classes.push(`border-${color}`)
        return classes
      }

      // margin | padding: lettera per lato (top→t, right→e, bottom→b, left→s)
      const prefix = key === 'margin' ? 'm' : 'p'
      const letter: Record<string, string> = { top: 't', right: 'e', bottom: 'b', left: 's' }
      return active.map(d => `${prefix}${letter[d]}-${weight}`)
    }

    // riscrive le classi della famiglia attiva con quelle generate dallo stato
    box_set = (classes: string[]) => {
      const node = SELECTION.target_node.value
      if (!SELECTION.coordinates.value.length || !node) return console.error('Nessun nodo selezionato')

      HISTORY.push_state()
      const family = this.box_family[this.box_state.value.key] ?? /$.^/
      const kept = (node.className ?? '').split(/\s+/).filter(c => c && !family.test(c))
      CV.sheet_update(SELECTION.coordinates.value, 'className', [...kept, ...classes].join(' '))
    }

    // applica uno stato parziale: weight/color ereditati dalla modale se omessi
    // (weight 0 → 1: altrimenti il primo click su una direction non produrrebbe nulla)
    box_apply = (directions: Record<string, boolean>, weight?: number, color?: string) => {
      const g = this.box.value
      const w = weight ?? (g.weight || 1)
      const c = color ?? g.color.replace(/^border-/, '')
      this.box_set(this.box_classes(directions, w, c))
    }

    // lati fisici attuali come record (directions è una array: none/all sono pseudo-voci)
    private box_sides = (): Record<string, boolean> =>
      Object.fromEntries(
        this.box.value.directions
          .filter(d => ['top', 'right', 'bottom', 'left'].includes(d.key))
          .map(d => [d.key, d.value])
      )

    box_direction = (key: string) => {
      if (key === 'all') return this.box_all()
      if (key === 'none') return this.box_none()
      const dirs = this.box_sides()
      this.box_apply({ ...dirs, [key]: !dirs[key] })
    }
    box_all = () => this.box_apply({ top: true, right: true, bottom: true, left: true })
    box_none = () => this.box_apply({ top: false, right: false, bottom: false, left: false })
    // la famiglia attiva deve avere almeno una classe sul nodo,
    // altrimenti non c'è nulla da ridimensionare
    private box_has_family = () => {
      const node = SELECTION.target_node.value
      const family = this.box_family[this.box_state.value.key]
      return !!node && !!family && (node.className ?? '').split(/\s+/).some(c => family.test(c))
    }
    private box_no_family = () =>
      console.error('Nessuna classe', this.box_state.value.key, 'sul nodo selezionato')

    box_weight = (delta: number) => {
      if (!this.box_has_family()) return this.box_no_family()
      const g = this.box.value
      this.box_apply(this.box_sides(), Math.min(5, Math.max(0, g.weight + delta)))
    }
    // valore assoluto da input (1-5)
    box_weight_set = (e: Event) => {
      if (!this.box_has_family()) return this.box_no_family()
      const value = Math.min(5, Math.max(0, Math.round(Number((e.target as HTMLInputElement).value)) || 0))
      this.box_apply(this.box_sides(), value)
    }
    box_color = (label: string) => {
      const g = this.box.value
      this.box_apply(this.box_sides(), undefined, g.color === `border-${label}` ? '' : label)
    }

    // inserisce il nodo icon (render <i class="bi ...">) nel punto del cursore
    // dell'editor attivo, seguito da uno spazio
    icon_insert = (icon: string) => {
      const e = this.active_editor.value
      if (!e || e.isDestroyed) return console.error('Nessun editor attivo')
      HISTORY.push_state()
      e.chain().focus()
        .insertContent([
          { type: 'icon', attrs: { icon } },
          { type: 'text', text: ' ' },
        ])
        .run()
    }

    // IMMAGINI: solo inline (nel testo), con resize. src = dataURL (file)
    // o URL esterno: nessun upload, il dato vive nel JSON del paragrafo
    // in memoria e si perde al reload (fase di test)
    image_insert = (src: string) => {
      const e = this.active_editor.value
      if (!e || e.isDestroyed) return console.error('Nessun editor attivo')
      if (!src) return console.error('Nessuna immagine selezionata')
      HISTORY.push_state()
      e.chain().focus()
        .insertContent({ type: 'image', attrs: { src } })
        .run()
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
