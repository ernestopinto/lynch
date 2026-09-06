<script setup lang="ts">
import { storeToRefs } from 'pinia'
import { useStoryBoardStore } from '../stores/story-board.store'

const storyBoardStore = useStoryBoardStore()
const { generatedStoryPreview } = storeToRefs(storyBoardStore)
</script>

<template>
  <div class="min-h-0 min-w-0 flex-1 space-y-5 overflow-y-auto rounded-xl border border-slate-700 bg-slate-950/60 p-5 [overflow-wrap:anywhere]">
    <section v-for="section in generatedStoryPreview" :key="section.chain.id" class="space-y-3">
      <div class="flex items-center gap-2 border-b border-slate-700 pb-2">
        <span class="size-2.5 rounded-full" :style="{ backgroundColor: section.chain.color }" />
        <h3 class="font-semibold text-white">{{ section.chain.name }}</h3>
      </div>
      <div v-if="section.warnings.length" class="space-y-1 rounded-lg border border-amber-400/30 bg-amber-400/10 p-3">
        <p v-for="warning in section.warnings" :key="`${warning.type}-${warning.message}`" class="text-xs text-amber-200">
          {{ warning.message }}
        </p>
      </div>
      <div class="space-y-3 text-sm leading-7 text-slate-300">
        <p v-for="(paragraph, index) in section.paragraphs" :key="index">{{ paragraph }}</p>
        <p v-if="section.paragraphs.length === 0" class="italic text-slate-500">No story text in this chain.</p>
      </div>
    </section>
  </div>
</template>
