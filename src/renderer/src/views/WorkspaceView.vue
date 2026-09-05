<script setup lang="ts">
import { ref } from 'vue'
import EventBoard from '../components/EventBoard.vue'
import GeneratedStoryPreview from '../components/GeneratedStoryPreview.vue'

const isPreviewCollapsed = ref(false)

function collapsePreview(): void {
  isPreviewCollapsed.value = true
}

function expandPreview(): void {
  isPreviewCollapsed.value = false
}
</script>

<template>
  <main
    class="grid min-h-0 flex-1 gap-5 overflow-auto p-5"
    :class="isPreviewCollapsed
      ? 'lg:grid-cols-[3rem_minmax(560px,1fr)]'
      : 'lg:grid-cols-[minmax(300px,0.72fr)_minmax(560px,1.5fr)]'"
  >
    <section :class="isPreviewCollapsed ? 'min-h-[28rem]' : 'flex min-h-0 flex-col gap-3'">
      <template v-if="!isPreviewCollapsed">
        <div class="flex items-start justify-between gap-3">
          <div>
            <p class="text-xs font-semibold uppercase tracking-[0.2em] text-amber-300">Preview</p>
            <h2 class="mt-1 text-xl font-semibold text-white">Generated Story Preview</h2>
          </div>
          <button
            type="button"
            class="mt-1 grid size-8 shrink-0 place-items-center rounded-md border border-slate-700 text-slate-300 hover:border-slate-500 hover:bg-slate-900 hover:text-white"
            title="Collapse preview"
            aria-label="Collapse preview"
            @click="collapsePreview"
          >
            <svg class="size-4" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M15 18l-6-6 6-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
          </button>
        </div>
        <GeneratedStoryPreview />
      </template>
      <button
        v-else
        type="button"
        class="flex h-full min-h-[28rem] w-12 items-start justify-center rounded-xl border border-slate-700 bg-slate-950/60 px-0 py-3 text-slate-300 hover:border-slate-500 hover:bg-slate-900 hover:text-white"
        title="Expand preview"
        aria-label="Expand preview"
        @click="expandPreview"
      >
        <svg class="size-5" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M9 18l6-6-6-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
      </button>
    </section>

    <section class="flex min-h-[28rem] flex-col gap-3">
      <div>
        <p class="text-xs font-semibold uppercase tracking-[0.2em] text-amber-300">Canvas</p>
        <h2 class="mt-1 text-xl font-semibold text-white">Event Board</h2>
      </div>
      <div class="min-h-0 flex-1">
        <EventBoard />
      </div>
    </section>
  </main>
</template>
