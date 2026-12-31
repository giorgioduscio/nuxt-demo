<script setup lang="ts">
import { EditorContent, useEditor } from '@tiptap/vue-3'
import StarterKit from '@tiptap/starter-kit'
import TextAlign from '@tiptap/extension-text-align'
import Image from '@tiptap/extension-image'
import { Extension, Mark, Node, mergeAttributes } from '@tiptap/core'
import type { Editor, JSONContent } from '@tiptap/core'

// mark inline: formattazioni applicabili a porzioni di testo (come bold)
const Small = Mark.create({
  name: 'small',
  parseHTML: () => [{ tag: 'small' }],
  renderHTML: () => ['small', 0],
})
const Monospace = Mark.create({
  name: 'monospace',
  parseHTML: () => [{ tag: 'span.font-monospace' }],
  renderHTML: () => ['span', { class: 'font-monospace' }, 0],
})
const TextShadow = Mark.create({
  name: 'textShadow',
  parseHTML: () => [{ tag: 'span.text-shadow' }],
  renderHTML: () => ['span', { class: 'text-shadow' }, 0],
})

// attributo blocco: .lead di Bootstrap sul textblock corrente (stesso schema di TextAlign)
const LEAD_TYPES = ['heading', 'paragraph', 'bulletList', 'orderedList', 'listItem']
const Lead = Extension.create({
  name: 'lead',
  addGlobalAttributes() {
    return [{
      types: LEAD_TYPES,
      attributes: {
        lead: {
          default: null,
          parseHTML: el => el.classList.contains('lead') ? true : null,
          renderHTML: attrs => attrs.lead ? { class: 'lead' } : {},
        },
      },
    }]
  },
  addCommands() {
    return {
      toggleLead: () => ({ editor, commands }) => {
        const apply = editor.isActive({ lead: true })
          ? (t: string) => commands.resetAttributes(t, 'lead')
          : (t: string) => commands.updateAttributes(t, { lead: true })
        return LEAD_TYPES.map(apply).some(Boolean)
      },
    }
  },
})

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    lead: {
      toggleLead: () => ReturnType
    }
  }
}

// nodo inline atomico: icona Bootstrap (<i class="bi bi-...">) inserita dalla modale icone
const IconNode = Node.create({
  name: 'icon',
  inline: true,
  group: 'inline',
  atom: true,
  addAttributes() {
    return {
      icon: {
        default: '',
        // 'bi-star' → class "bi bi-star"; l'attributo icon non finisce nel DOM
        parseHTML: el => (el as HTMLElement).className.split(/\s+/).filter(c => c && c !== 'bi').join(' '),
        renderHTML: () => ({}),
      },
    }
  },
  parseHTML: () => [{ tag: 'i.bi' }],
  renderHTML: ({ node, HTMLAttributes }) =>
    ['i', mergeAttributes(HTMLAttributes, { class: `bi ${node.attrs.icon}` })],
})

// unica estensione immagine: inline (nel testo) con resize via maniglie.
// ResizableNodeView built-in di Tiptap, proporzioni sempre preservate
const InlineImage = Image.configure({
  inline: true,
  allowBase64: true,
  resize: {
    enabled: true,
    directions: ['right', 'bottom-right'],
    minWidth: 24,
    minHeight: 24,
    alwaysPreserveAspectRatio: true,
  },
})

const props = defineProps<{ modelValue?: JSONContent | string, show_toolbar?: boolean }>()
const emit = defineEmits<{
  'update:modelValue': [value: JSONContent]
  focus: [editor: Editor]
  blur: [editor: Editor]
}>()

const editor = useEditor({
  content: props.modelValue || '',
  extensions: [StarterKit, TextAlign.configure({ types: LEAD_TYPES }), Lead, Small, Monospace, TextShadow, IconNode, InlineImage],
  //@ts-ignore
  immediatelyRender: false, // necessario per SSR/Nuxt
  onUpdate: ({ editor }) => emit('update:modelValue', editor.getJSON()),
  onFocus: ({ editor }) => emit('focus', editor),
  onBlur: ({ editor }) => emit('blur', editor),
})

// sincronizza il contenuto quando modelValue cambia dall'esterno
// (undo/redo, paste, upload) senza generare loop di update
watch(() => props.modelValue, (value) => {
  if (editor.value && JSON.stringify(value) !== JSON.stringify(editor.value.getJSON())) {
    editor.value.commands.setContent(value || '', { emitUpdate: false })
  }
})
</script>

<template>
  <EditorContent :editor="editor" />
</template>
<style lang="sass" scoped>
  // ProseMirror crea il DOM in modo imperativo: serve :deep()
  // eredita il colore del contenitore (es. text-bg-* applicato al paragrafo)
  :deep(.ProseMirror) :is(p, h1, h2, h3, h4, h5, h6, li, blockquote, pre)
    color: inherit

  :deep(p), :deep(h1), :deep(h2), :deep(h3), :deep(h4), :deep(h5), :deep(h6)
    margin: 0 !important

  // placeholder CSS-only: paragrafo vuoto (vuoto o solo <br>)
  :deep(.ProseMirror) p:first-child:is(:empty, :has(> br:only-child))::before
    content: 'Inserisci testo...'
    color: #6c757d
    float: left
    height: 0
    pointer-events: none

  // ombra testo: mark textShadow → span.text-shadow
  :deep(.text-shadow)
    text-shadow: 1px 1px 2px rgba(0, 0, 0, 0.35)

  // immagini: non eccedono la larghezza del paragrafo
  :deep(img)
    max-width: 100%
    height: auto

  // maniglie di resize (ResizableNodeView): quadratini ai bordi
  :deep([data-resize-handle])
    width: 10px
    height: 10px
    background: #0d6efd
    border: 1px solid #fff
    border-radius: 2px
    z-index: 10
  :deep([data-resize-handle="right"])
    cursor: ew-resize
  :deep([data-resize-handle="bottom-right"])
    cursor: nwse-resize
</style>