<script setup lang="ts">
import { onMounted, ref } from 'vue'
import NotePopover from './NotePopover.vue'

const props = defineProps<{
  anchor: () => DOMRect | null
  word: string
  text: string
  existing: boolean
}>()
const emit = defineEmits<{ save: [text: string]; cancel: []; delete: [] }>()
const draft = ref(props.text)
const input = ref<HTMLTextAreaElement | null>(null)

function save(): void {
  if (draft.value.trim()) emit('save', draft.value.trim())
}

onMounted(() => input.value?.focus())
</script>

<template>
  <NotePopover :anchor="anchor" interactive @dismiss="emit('cancel')">
    <form role="dialog" aria-label="Event note" @submit.prevent="save" @keydown.esc.prevent="emit('cancel')">
      <div class="mb-2 truncate text-xs font-semibold" :title="word">Note on “{{ word }}”</div>
      <textarea
        ref="input"
        v-model="draft"
        aria-label="Note text"
        placeholder="Write a note…"
        maxlength="10000"
        rows="4"
        class="w-full resize-y rounded border border-slate-300 bg-white p-2 text-sm text-slate-900 outline-none focus:border-amber-500"
        @keydown.ctrl.enter.prevent="save"
      />
      <div class="mt-2 flex items-center gap-2 text-xs">
        <button v-if="existing" type="button" class="mr-auto rounded px-2 py-1.5 text-red-700 hover:bg-red-50" @click="emit('delete')">Delete note</button>
        <button type="button" class="ml-auto rounded px-2 py-1.5 hover:bg-slate-100" @click="emit('cancel')">Cancel</button>
        <button type="submit" :disabled="!draft.trim()" class="rounded bg-amber-300 px-3 py-1.5 font-semibold disabled:opacity-40">OK</button>
      </div>
    </form>
  </NotePopover>
</template>
