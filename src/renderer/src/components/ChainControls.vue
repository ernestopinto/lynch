<script setup lang="ts">
import { ref } from 'vue'
import { storeToRefs } from 'pinia'
import { useStoryBoardStore } from '../stores/story-board.store'

const storyBoardStore = useStoryBoardStore()
const { chains, chainWarnings, selectedChainId } = storeToRefs(storyBoardStore)
const newChainName = ref('')
const emit = defineEmits<{ createEvent: [] }>()

function eventCount(chainId: string): number {
  return storyBoardStore.events.filter((event) => event.chainId === chainId).length
}

function createChain(): void {
  if (storyBoardStore.createChain(newChainName.value)) {
    newChainName.value = ''
  }
}

function renameSelectedChain(domEvent: Event): void {
  if (selectedChainId.value && domEvent.currentTarget instanceof HTMLInputElement) {
    storyBoardStore.renameChain(selectedChainId.value, domEvent.currentTarget.value)
  }
}

function deleteSelectedChain(): void {
  if (selectedChainId.value) {
    storyBoardStore.deleteChain(selectedChainId.value)
  }
}
</script>

<template>
  <aside class="space-y-3 rounded-xl border border-slate-700 bg-slate-950/70 p-3">
    <div class="flex items-center justify-between">
      <h3 class="text-xs font-bold uppercase tracking-[0.16em] text-slate-300">Story chains</h3>
      <div class="flex gap-2">
        <button
          type="button"
          class="rounded-md bg-amber-300 px-2.5 py-1 text-xs font-bold text-slate-950 hover:bg-amber-200"
          @click="emit('createEvent')"
        >
          + Event
        </button>
        <button
          v-if="storyBoardStore.selectedChain"
          type="button"
          class="rounded-md border border-rose-500/60 px-2.5 py-1 text-xs font-bold text-rose-200 hover:bg-rose-500/15"
          title="Delete selected chain"
          @click="deleteSelectedChain"
        >
          Delete
        </button>
      </div>
    </div>

    <div class="flex flex-wrap gap-2">
      <button
        v-for="chain in chains"
        :key="chain.id"
        type="button"
        class="flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs transition-colors"
        :class="chain.id === selectedChainId
          ? 'border-white bg-slate-700 text-white'
          : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-500'"
        @click="storyBoardStore.selectChain(chain.id)"
      >
        <span class="size-2 rounded-full" :style="{ backgroundColor: chain.color }" />
        {{ chain.name }}
        <span class="text-slate-400">{{ eventCount(chain.id) }}</span>
        <span v-if="chainWarnings[chain.id]?.length" class="text-amber-300" title="Chain has warnings">⚠</span>
      </button>
    </div>

    <div class="grid gap-2 sm:grid-cols-2">
      <form class="flex gap-2" @submit.prevent="createChain">
        <input
          v-model="newChainName"
          class="min-w-0 flex-1 rounded-md border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs outline-none focus:border-amber-300"
          placeholder="New chain name"
        />
        <button type="submit" class="rounded-md border border-slate-600 px-3 text-xs hover:bg-slate-800">Add</button>
      </form>
      <input
        v-if="storyBoardStore.selectedChain"
        :key="storyBoardStore.selectedChain.id"
        :value="storyBoardStore.selectedChain.name"
        class="rounded-md border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs outline-none focus:border-amber-300"
        aria-label="Rename selected chain"
        @change="renameSelectedChain"
      />
    </div>
  </aside>
</template>
