<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, watch } from 'vue'
import { Handle, Position, useVueFlow } from '@vue-flow/core'
import {
  DEFAULT_STORY_EVENT_DIMENSIONS,
  MIN_STORY_EVENT_DIMENSIONS,
  type StoryDimensions
} from '../../../shared/story.schemas'
import type { StoryEventNodeData } from '../stores/story-board.store'
import { useStoryBoardStore } from '../stores/story-board.store'
import EventTextEditor from './EventTextEditor.vue'
import type { EventContent } from '../editor/event-note.mapper'

const props = defineProps<{ id: string; data: StoryEventNodeData; selected: boolean; hideDescription?: boolean }>()
const storyBoardStore = useStoryBoardStore()
const { updateNodeInternals, viewport } = useVueFlow()

interface ResizeState {
  pointerId: number
  startX: number
  startY: number
  startWidth: number
  startHeight: number
  handleElement: HTMLElement
}

const cardDimensions = computed<StoryDimensions>(() =>
  normalizeDimensions(props.data.event.dimensions ?? DEFAULT_STORY_EVENT_DIMENSIONS)
)
const cardStyle = computed<Record<string, string>>(() => ({
  borderColor: props.data.chainColor,
  width: `${cardDimensions.value.width}px`,
  height: props.hideDescription ? 'auto' : `${cardDimensions.value.height}px`
}))
let resizeState: ResizeState | null = null

watch(() => props.hideDescription, () => {
  void nextTick(() => updateNodeInternals([props.id]))
})

function onTitleInput(domEvent: Event): void {
  if (domEvent.currentTarget instanceof HTMLInputElement) {
    storyBoardStore.updateEventTitle(props.id, domEvent.currentTarget.value)
  }
}

function onTextChange(content: EventContent): void {
  storyBoardStore.updateEventContent(props.id, content.text, content.notes)
}

function startResize(domEvent: PointerEvent): void {
  if (!(domEvent.currentTarget instanceof HTMLElement)) {
    return
  }

  domEvent.currentTarget.setPointerCapture(domEvent.pointerId)
  resizeState = {
    pointerId: domEvent.pointerId,
    startX: domEvent.clientX,
    startY: domEvent.clientY,
    startWidth: cardDimensions.value.width,
    startHeight: cardDimensions.value.height,
    handleElement: domEvent.currentTarget
  }
  window.addEventListener('pointermove', onResizeMove)
  window.addEventListener('pointerup', stopResize)
  window.addEventListener('pointercancel', stopResize)
}

function onResizeMove(domEvent: PointerEvent): void {
  if (!resizeState || domEvent.pointerId !== resizeState.pointerId) {
    return
  }

  const zoom = viewport.value.zoom || 1
  const nextDimensions = normalizeDimensions({
    width: resizeState.startWidth + ((domEvent.clientX - resizeState.startX) / zoom),
    height: resizeState.startHeight + ((domEvent.clientY - resizeState.startY) / zoom)
  })
  storyBoardStore.updateEventDimensions(props.id, nextDimensions)
  void nextTick(() => updateNodeInternals([props.id]))
}

function stopResize(domEvent: PointerEvent): void {
  if (!resizeState || domEvent.pointerId !== resizeState.pointerId) {
    return
  }

  onResizeMove(domEvent)
  if (resizeState.handleElement.hasPointerCapture(domEvent.pointerId)) {
    resizeState.handleElement.releasePointerCapture(domEvent.pointerId)
  }
  resizeState = null
  window.removeEventListener('pointermove', onResizeMove)
  window.removeEventListener('pointerup', stopResize)
  window.removeEventListener('pointercancel', stopResize)
  void nextTick(() => updateNodeInternals([props.id]))
}

function normalizeDimensions(dimensions: StoryDimensions): StoryDimensions {
  return {
    width: Math.max(MIN_STORY_EVENT_DIMENSIONS.width, Math.round(dimensions.width)),
    height: Math.max(MIN_STORY_EVENT_DIMENSIONS.height, Math.round(dimensions.height))
  }
}

onBeforeUnmount(() => {
  window.removeEventListener('pointermove', onResizeMove)
  window.removeEventListener('pointerup', stopResize)
  window.removeEventListener('pointercancel', stopResize)
})
</script>

<template>
  <article
    class="relative flex flex-col rounded-md border bg-amber-100 text-slate-900 shadow-xl transition-shadow"
    :class="selected ? 'ring-2 ring-white ring-offset-2 ring-offset-slate-900' : ''"
    :style="cardStyle"
  >
    <Handle type="target" :position="Position.Left" class="story-handle" />
    <div class="flex shrink-0 items-center justify-between rounded-t-md px-3 py-2" :style="{ backgroundColor: data.chainColor }">
      <span class="min-w-0 flex-1 whitespace-normal break-words text-[10px] font-bold uppercase tracking-wider text-slate-950">
        {{ data.chainName }}
      </span>
      <button
        type="button"
        class="nodrag shrink-0 rounded px-1.5 text-sm font-bold text-slate-800 hover:bg-black/10"
        title="Delete event"
        @pointerdown.stop
        @click.stop="storyBoardStore.deleteEvent(id)"
      >
        ×
      </button>
    </div>
    <div class="flex min-h-0 flex-1 flex-col gap-2 p-3">
      <input
        :value="data.event.title"
        class="nodrag shrink-0 border-b border-amber-300 bg-transparent pb-1 text-sm font-bold outline-none focus:border-slate-700"
        aria-label="Event title"
        @pointerdown.stop
        @input="onTitleInput"
      />
      <EventTextEditor
        v-if="!hideDescription"
        :text="data.event.text"
        :notes="data.event.notes ?? []"
        @change="onTextChange"
      />
    </div>
    <button
      v-if="!hideDescription"
      type="button"
      class="nodrag nopan absolute bottom-1 right-1 flex h-5 w-5 cursor-se-resize items-center justify-center rounded-sm border border-slate-600/50 bg-slate-900/15 text-slate-700 hover:bg-slate-900/25 hover:text-slate-900"
      aria-label="Resize event card"
      title="Resize event card"
      @pointerdown.stop.prevent="startResize"
    >
      <svg aria-hidden="true" class="h-3.5 w-3.5" viewBox="0 0 16 16" fill="none">
        <path d="M6 2H2v4M10 14h4v-4M2.5 5.5 6 2M13.5 10.5 10 14" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" />
      </svg>
    </button>
    <Handle type="source" :position="Position.Right" class="story-handle" />
  </article>
</template>
