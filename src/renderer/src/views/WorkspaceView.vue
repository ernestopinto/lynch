<script setup lang="ts">
import { ref } from 'vue'
import EventBoard from '../components/EventBoard.vue'
import ChainControls from '../components/ChainControls.vue'
import GeneratedStoryPreview from '../components/GeneratedStoryPreview.vue'
import { useStoryBoardStore } from '../stores/story-board.store'
import TheStoryExportDialog from '../components/TheStoryExportDialog.vue'
import { ExportMode, type StoryExportOptions } from '../../../shared/story-export.models'

const storyBoardStore = useStoryBoardStore()

const isPreviewCollapsed = ref(false)
const areEventDescriptionsHidden = ref(false)
const exportMode = ref<ExportMode | null>(null)

function openExport(mode: ExportMode): void {
  storyBoardStore.error = null
  exportMode.value = mode
}

async function submitExport(options: StoryExportOptions): Promise<void> {
  await storyBoardStore.exportStory(options)
  if (!storyBoardStore.error) exportMode.value = null
}

function collapsePreview(): void {
  isPreviewCollapsed.value = true
}

function expandPreview(): void {
  isPreviewCollapsed.value = false
}
</script>

<template>
  <TheStoryExportDialog
    v-if="exportMode && storyBoardStore.activeProject"
    :mode="exportMode"
    :project-title="storyBoardStore.activeProject.name"
    :busy="storyBoardStore.isExporting"
    :error="storyBoardStore.error"
    @close="exportMode = null"
    @submit="submitExport"
  />
  <main
    class="workspace min-h-0 min-w-0 flex-1 gap-5 overflow-auto p-5"
    :class="{ 'workspace--collapsed': isPreviewCollapsed }"
  >
    <section class="workspace-sidebar min-w-0 gap-3">
      <template v-if="!isPreviewCollapsed">
        <ChainControls>
          <template #header-actions>
            <button
              type="button"
              class="grid size-8 shrink-0 place-items-center rounded-md border border-slate-700 text-slate-300 hover:border-slate-500 hover:bg-slate-900 hover:text-white"
              title="Collapse preview"
              aria-label="Collapse preview"
              @click="collapsePreview"
            >
              <svg class="size-4" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M15 18l-6-6 6-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
              </svg>
            </button>
          </template>
        </ChainControls>
        <div class="flex min-h-0 min-w-0 flex-col gap-3">
          <div class="flex shrink-0 flex-wrap items-start justify-between gap-3">
            <div class="min-w-0 flex-1">
              <p class="text-xs font-semibold uppercase tracking-[0.2em] text-amber-300">Preview</p>
              <h2 class="mt-1 text-xl font-semibold text-white">Generated Story Preview</h2>
            </div>
            <div class="ml-auto mt-1 flex flex-wrap gap-2">
              <button
                type="button"
                class="shrink-0 rounded-md bg-amber-300 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-amber-200 disabled:opacity-50"
                :disabled="!storyBoardStore.activeProject || storyBoardStore.isLoading || storyBoardStore.isExporting"
                @click="openExport(ExportMode.titles)"
              >
                 Export Titles .docx
              </button>
              <button
                type="button"
                class="shrink-0 rounded-md bg-amber-300 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-amber-200 disabled:opacity-50"
                :disabled="!storyBoardStore.activeProject || storyBoardStore.isLoading || storyBoardStore.isExporting"
                @click="openExport(ExportMode.full)"
              >
                {{ storyBoardStore.isExporting ? 'Exporting…' : 'Export .docx' }}
              </button>
            </div>
          </div>
          <GeneratedStoryPreview />
        </div>
      </template>
      <button
        v-else
        type="button"
        class="flex h-full w-12 items-start justify-center rounded-xl border border-slate-700 bg-slate-950/60 px-0 py-3 text-slate-300 hover:border-slate-500 hover:bg-slate-900 hover:text-white"
        title="Expand preview"
        aria-label="Expand preview"
        @click="expandPreview"
      >
        <svg class="size-5" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M9 18l6-6-6-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
      </button>
    </section>

    <section class="workspace-board flex min-h-0 min-w-0 flex-col gap-3">
      <div class="flex shrink-0 flex-wrap items-center justify-between gap-3">
        <div>
          <p class="text-xs font-semibold uppercase tracking-[0.2em] text-amber-300">Canvas</p>
          <h2 class="mt-1 text-xl font-semibold text-white">Event Board</h2>
        </div>
        <button
          type="button"
          class="rounded-md bg-amber-300 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-amber-200 disabled:opacity-50"
          :aria-pressed="areEventDescriptionsHidden"
          :title="areEventDescriptionsHidden ? 'Show event descriptions' : 'Hide event descriptions'"
          :disabled="!storyBoardStore.activeProject || storyBoardStore.isLoading"
          @click="areEventDescriptionsHidden = !areEventDescriptionsHidden"
        >
          Hide/Show Events
        </button>
      </div>
      <div class="min-h-0 min-w-0 flex-1 overflow-auto">
        <EventBoard :hide-event-descriptions="areEventDescriptionsHidden" />
      </div>
    </section>
  </main>
</template>

<style scoped>
.workspace {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  align-content: start;
}

.workspace-sidebar {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  grid-template-rows: repeat(2, minmax(24rem, 50dvh));
}

.workspace-board {
  height: max(36rem, 75dvh);
}

.workspace--collapsed .workspace-sidebar {
  display: block;
  height: 3rem;
}

@media (min-width: 1280px) {
  .workspace {
    grid-template-columns: minmax(0, 0.72fr) minmax(0, 1.5fr);
    grid-template-rows: minmax(40rem, 1fr);
  }

  .workspace-sidebar {
    min-height: 0;
    grid-template-rows: repeat(2, minmax(0, 1fr));
  }

  .workspace-board,
  .workspace--collapsed .workspace-sidebar {
    height: auto;
  }

  .workspace--collapsed {
    grid-template-columns: 3rem minmax(0, 1fr);
  }
}
</style>
