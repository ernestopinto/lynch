<script setup lang="ts">
import { onBeforeUnmount } from 'vue'
import StarterKit from '@tiptap/starter-kit'
import { EditorContent, useEditor } from '@tiptap/vue-3'

const editor = useEditor({
  extensions: [StarterKit],
  content: '<p>The generated story will appear here in a later phase.</p>',
  editorProps: {
    attributes: {
      class: 'min-h-40 p-4 text-sm leading-7 text-slate-300 outline-none'
    }
  }
})

onBeforeUnmount(() => editor.value?.destroy())
</script>

<template>
  <div class="overflow-hidden rounded-xl border border-slate-700 bg-slate-950/60">
    <div class="flex gap-2 border-b border-slate-700 p-2">
      <button
        type="button"
        class="rounded px-3 py-1 text-sm text-slate-300 hover:bg-slate-800 disabled:opacity-40"
        :class="{ 'bg-amber-300 text-slate-950': editor?.isActive('bold') }"
        :disabled="!editor"
        @click="editor?.chain().focus().toggleBold().run()"
      >
        Bold
      </button>
      <button
        type="button"
        class="rounded px-3 py-1 text-sm text-slate-300 hover:bg-slate-800 disabled:opacity-40"
        :class="{ 'bg-amber-300 text-slate-950': editor?.isActive('italic') }"
        :disabled="!editor"
        @click="editor?.chain().focus().toggleItalic().run()"
      >
        Italic
      </button>
    </div>
    <EditorContent :editor="editor" />
  </div>
</template>
