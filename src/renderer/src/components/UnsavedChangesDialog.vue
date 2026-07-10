<script setup lang="ts">
withDefaults(defineProps<{
  open: boolean
  title?: string
  message?: string
}>(), {
  title: 'Save changes before switching?',
  message: 'The current project contains unsaved changes. Save them, discard them, or cancel the project change.'
})

const emit = defineEmits<{
  cancel: []
  discard: []
  save: []
}>()
</script>

<template>
  <Teleport to="body">
    <div v-if="open" class="fixed inset-0 z-50 grid place-items-center bg-slate-950/75 p-4">
      <section class="w-full max-w-md rounded-xl border border-slate-700 bg-slate-900 p-5 text-slate-100 shadow-2xl" role="alertdialog" aria-modal="true" aria-label="Unsaved changes">
        <h2 class="text-lg font-semibold text-white">{{ title }}</h2>
        <p class="mt-2 text-sm leading-6 text-slate-300">
          {{ message }}
        </p>
        <div class="mt-5 flex flex-wrap justify-end gap-2">
          <button type="button" class="rounded-md border border-slate-600 px-4 py-2 text-xs hover:bg-slate-800" @click="emit('cancel')">
            Cancel
          </button>
          <button type="button" class="rounded-md border border-rose-500/60 px-4 py-2 text-xs text-rose-200 hover:bg-rose-500/10" @click="emit('discard')">
            Don’t save
          </button>
          <button type="button" class="rounded-md bg-amber-300 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-200" @click="emit('save')">
            Save and continue
          </button>
        </div>
      </section>
    </div>
  </Teleport>
</template>
