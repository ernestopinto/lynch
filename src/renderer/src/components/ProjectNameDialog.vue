<script setup lang="ts">
import { nextTick, ref, watch } from 'vue'

const props = defineProps<{
  open: boolean
  title: string
  initialValue: string
  submitLabel: string
}>()

const emit = defineEmits<{
  close: []
  submit: [name: string]
}>()

const name = ref('')
const input = ref<HTMLInputElement | null>(null)

watch(
  () => props.open,
  async (open) => {
    if (open) {
      name.value = props.initialValue
      await nextTick()
      input.value?.focus()
      input.value?.select()
    }
  }
)

function submit(): void {
  const trimmedName = name.value.trim()
  if (trimmedName) {
    emit('submit', trimmedName)
  }
}
</script>

<template>
  <Teleport to="body">
    <div v-if="open" class="fixed inset-0 z-50 grid place-items-center bg-slate-950/75 p-4" @mousedown.self="emit('close')">
      <section class="w-full max-w-sm rounded-xl border border-slate-700 bg-slate-900 p-5 text-slate-100 shadow-2xl" role="dialog" aria-modal="true" :aria-label="title">
        <h2 class="text-lg font-semibold text-white">{{ title }}</h2>
        <form class="mt-4 space-y-4" @submit.prevent="submit">
          <label class="block space-y-1.5 text-xs font-semibold text-slate-300">
            Project name
            <input
              ref="input"
              v-model="name"
              class="w-full rounded-md border border-slate-600 bg-slate-950 px-3 py-2.5 text-sm text-white outline-none focus:border-amber-300"
              maxlength="120"
              required
            />
          </label>
          <div class="flex justify-end gap-2">
            <button type="button" class="rounded-md border border-slate-600 px-4 py-2 text-xs hover:bg-slate-800" @click="emit('close')">
              Cancel
            </button>
            <button type="submit" class="rounded-md bg-amber-300 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-200" :disabled="!name.trim()">
              {{ submitLabel }}
            </button>
          </div>
        </form>
      </section>
    </div>
  </Teleport>
</template>
