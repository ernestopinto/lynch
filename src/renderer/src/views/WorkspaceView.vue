<script setup lang="ts">
import EventBoardSmoke from '../components/EventBoardSmoke.vue'
import RichTextSmoke from '../components/RichTextSmoke.vue'
</script>

<template>
  <main class="grid flex-1 gap-5 overflow-auto p-5 lg:grid-cols-[minmax(300px,0.85fr)_minmax(480px,1.4fr)]">
    <section class="flex min-h-0 flex-col gap-3">
      <div>
        <p class="text-xs font-semibold uppercase tracking-[0.2em] text-amber-300">Preview</p>
        <h2 class="mt-1 text-xl font-semibold text-white">Generated Story Preview</h2>
      </div>
      <RichTextSmoke />
    </section>

    <section class="flex min-h-[28rem] flex-col gap-3">
      <div>
        <p class="text-xs font-semibold uppercase tracking-[0.2em] text-amber-300">Canvas</p>
        <h2 class="mt-1 text-xl font-semibold text-white">Event Board</h2>
      </div>
      <div class="min-h-0 flex-1">
        <EventBoardSmoke />
      </div>
    </section>
  </main>
</template>
