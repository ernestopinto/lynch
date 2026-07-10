<script setup lang="ts">
defineProps<{
  open: boolean
  projectName: string
}>()

const emit = defineEmits<{
  cancel: []
  confirm: []
}>()
</script>

<template>
  <Teleport to="body">
    <div v-if="open" class="fixed inset-0 z-50 grid place-items-center bg-slate-950/75 p-4">
      <section class="w-full max-w-md rounded-xl border border-rose-500/40 bg-slate-900 p-5 text-slate-100 shadow-2xl" role="alertdialog" aria-modal="true" aria-label="Delete project">
        <h2 class="text-lg font-semibold text-white">Delete “{{ projectName }}”?</h2>
        <p class="mt-2 text-sm leading-6 text-slate-300">
          This permanently deletes the project and all of its chains, events, and connectors.
        </p>
        <div class="mt-5 flex justify-end gap-2">
          <button type="button" class="rounded-md border border-slate-600 px-4 py-2 text-xs hover:bg-slate-800" @click="emit('cancel')">
            Cancel
          </button>
          <button type="button" class="rounded-md bg-rose-500 px-4 py-2 text-xs font-bold text-white hover:bg-rose-400" @click="emit('confirm')">
            Delete project
          </button>
        </div>
      </section>
    </div>
  </Teleport>
</template>
