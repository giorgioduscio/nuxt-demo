<script setup lang="ts">
import { EditorContent, useEditor } from '@tiptap/vue-3'
import StarterKit from '@tiptap/starter-kit'
import type { Editor, JSONContent } from '@tiptap/core'

const props = defineProps<{ modelValue?: JSONContent | string, show_toolbar?: boolean }>()
const emit = defineEmits<{
  'update:modelValue': [value: JSONContent]
  focus: [editor: Editor]
  blur: [editor: Editor]
}>()

const editor = useEditor({
  content: props.modelValue || '',
  extensions: [StarterKit],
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
</style>