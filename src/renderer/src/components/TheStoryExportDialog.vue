<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { ExportDocumentType, ExportMode, ExportPurpose, exportPurposeChoices, type StoryExportOptions } from '../../../shared/story-export.models'
import { changeExportPurpose, createExportOptions, exportFormatSummary, exportValidationMessage } from '../../../shared/story-export.mapper'

const props = defineProps<{ mode: ExportMode; projectTitle: string; busy: boolean; error: string | null }>()
const emit = defineEmits<{ close: []; submit: [options: StoryExportOptions] }>()
const dialog = ref<HTMLDialogElement | null>(null)
const options = ref(createExportOptions(props.mode, props.projectTitle))
const summary = computed(() => exportFormatSummary(options.value))
const validation = computed(() => exportValidationMessage(options.value))
const guidance = computed(() => exportPurposeChoices.find((choice) => choice.value === options.value.purpose)?.guidance ?? '')
const isFull = computed(() => props.mode === ExportMode.full)
const isLegacy = computed(() => options.value.purpose === ExportPurpose.legacy)
const isTreatment = computed(() => options.value.purpose === ExportPurpose.treatment)
const isEditing = computed(() => options.value.purpose === ExportPurpose.editing)
const modeLabel = computed(() => isFull.value ? 'Full story — descriptions, with optional titles and notes' : 'Titles only — an outline without descriptions or notes')
let previousFocus: HTMLElement | null = null

function selectPurpose(event: Event): void {
  if (!(event.target instanceof HTMLSelectElement)) return
  const value = event.target.value
  const choice = exportPurposeChoices.find((item) => item.value === value)
  if (choice) options.value = changeExportPurpose(options.value, choice.value)
}

function cancel(): void {
  if (props.busy) return
  dialog.value?.close()
  emit('close')
}

function submit(): void {
  if (!props.busy && !validation.value) emit('submit', { ...options.value })
}

onMounted(() => {
  previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null
  dialog.value?.showModal()
})
onBeforeUnmount(() => {
  dialog.value?.close()
  previousFocus?.focus()
})
</script>

<template>
  <Teleport to="body">
    <dialog ref="dialog" class="export-dialog rounded-xl border border-slate-700 bg-slate-900 p-0 text-slate-100 shadow-2xl" aria-labelledby="export-dialog-title" aria-describedby="export-mode" @cancel.prevent="cancel">
      <form class="flex h-[min(48rem,90dvh)] flex-col" @submit.prevent="submit">
        <header class="shrink-0 border-b border-slate-700 px-6 py-4">
          <h2 id="export-dialog-title" class="text-xl font-semibold">Export document</h2>
          <p id="export-mode" class="mt-1 text-sm text-slate-300">{{ modeLabel }}</p>
        </header>
        <div class="min-h-0 flex-1 overflow-y-auto px-6 py-4">
        <fieldset :disabled="busy" class="min-w-0 space-y-4">
          <label class="block text-sm font-semibold">Purpose and formatting
            <select :value="options.purpose" class="export-input mt-1" autofocus @change="selectPurpose">
              <option v-for="choice in exportPurposeChoices" :key="choice.value" :value="choice.value">{{ choice.label }}</option>
            </select>
          </label>
          <p class="text-sm leading-5 text-slate-300">{{ guidance }}</p>
          <label class="block text-sm font-semibold">Document title
            <input v-model="options.title" class="export-input mt-1" maxlength="200" required />
          </label>
          <label v-if="isTreatment" class="block text-sm font-semibold">Document type
            <select v-model="options.documentType" class="export-input mt-1">
              <option v-for="documentType in ExportDocumentType" :key="documentType" :value="documentType">{{ documentType }}</option>
            </select>
          </label>
          <div class="grid gap-3 sm:grid-cols-2">
            <label v-if="!isLegacy" class="export-check"><input v-model="options.titlePage" type="checkbox" /> Include title page</label>
            <label class="export-check"><input v-model="options.anonymous" type="checkbox" /> Anonymous export</label>
          </div>
          <label class="block text-sm font-semibold">Author or pen name
            <input v-model="options.author" class="export-input mt-1" maxlength="120" :disabled="options.anonymous" />
          </label>
          <p v-if="options.anonymous" class="text-xs leading-5 text-slate-400">Author identity is omitted from title-page and author metadata fields. Names in your text, notes, document title, or chosen filename are not removed.</p>
          <div class="grid gap-3 sm:grid-cols-2">
            <label class="export-check"><input v-model="options.numberPages" type="checkbox" /> Number pages</label>
            <label class="export-check"><input v-model="options.numberOutline" type="checkbox" /> {{ isFull ? 'Number chains' : 'Number chains and titles' }}</label>
            <label v-if="isEditing" class="export-check"><input v-model="options.doubleSpacing" type="checkbox" /> Double line spacing</label>
            <label class="export-check"><input v-model="options.chapterBreaks" type="checkbox" /> Start each chain on a new page</label>
            <template v-if="isFull">
              <label class="export-check"><input v-model="options.sceneBreaks" type="checkbox" /> Separate events with * * *</label>
              <label class="export-check"><input v-model="options.includeEventTitles" type="checkbox" /> Include event titles</label>
              <label class="export-check"><input v-model="options.includeNotes" type="checkbox" /> Include Notes</label>
            </template>
          </div>
          <p class="text-xs text-slate-400">{{ isFull ? 'Chain numbering: 1 - Heading, 2 - Heading. Event titles and descriptions stay unnumbered.' : 'Outline numbering: 1 - Heading, 1.1 - Title, 1.2 - Title, 2 - Heading, 2.1 - Title.' }}</p>
          <p class="text-xs text-slate-400">New pages treat chains as chapters. Scene separators treat events as scenes. Choose these only when they match your story structure.</p>
          <div class="border-t border-slate-700 pt-3" aria-live="polite">
            <h3 class="text-sm font-semibold">Output settings</h3>
            <p class="mt-1 text-sm leading-6 text-slate-300">{{ summary }}</p>
          </div>
          <p class="text-xs leading-5 text-slate-400">DOCX only. PDF and screenplay/Celtx export are not available yet. Recipient instructions take precedence; check the final file before submitting.</p>
          <p v-if="validation" class="text-sm text-amber-200" role="status">{{ validation }}</p>
          <p v-if="error" class="text-sm text-rose-300" role="alert">{{ error }}</p>
        </fieldset>
        </div>
        <footer class="flex shrink-0 justify-end gap-2 border-t border-slate-700 px-6 py-4">
          <button type="button" class="rounded-md border border-slate-600 px-4 py-2 text-sm disabled:opacity-50" :disabled="busy" @click="cancel">Cancel</button>
          <button type="submit" class="rounded-md bg-amber-300 px-4 py-2 text-sm font-bold text-slate-950 disabled:opacity-50" :disabled="busy || !!validation">{{ busy ? 'Exporting…' : 'Export DOCX' }}</button>
        </footer>
      </form>
    </dialog>
  </Teleport>
</template>

<style scoped>
.export-dialog { width: min(42rem, calc(100vw - 2rem)); max-height: 90dvh; margin: auto; overflow: hidden; }
.export-dialog::backdrop { background: rgb(2 6 23 / 80%); }
.export-input { display: block; width: 100%; border: 1px solid #475569; border-radius: 0.375rem; background: #020617; padding: 0.5rem 0.75rem; color: #fff; font-weight: 400; }
.export-input:focus-visible { outline: 2px solid #fcd34d; outline-offset: 2px; }
.export-input:disabled { opacity: 0.45; }
.export-check { display: flex; align-items: center; gap: 0.5rem; font-size: 0.875rem; }
.export-check input { accent-color: #fcd34d; }
</style>
