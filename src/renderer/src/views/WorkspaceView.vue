<script setup lang="ts">
import EventBoard from '../components/EventBoard.vue'
import GeneratedStoryPreview from '../components/GeneratedStoryPreview.vue'
</script>

<template>
  <main class="grid min-h-0 flex-1 gap-5 overflow-auto p-5 lg:grid-cols-[minmax(300px,0.72fr)_minmax(560px,1.5fr)]">
    <section class="flex min-h-0 flex-col gap-3">
      <div>
        <p class="text-xs font-semibold uppercase tracking-[0.2em] text-amber-300">Preview</p>
        <h2 class="mt-1 text-xl font-semibold text-white">Generated Story Preview</h2>
      </div>
      <GeneratedStoryPreview />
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
