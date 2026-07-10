<script setup lang="ts">
import { ref } from 'vue'
import { storeToRefs } from 'pinia'
import { Background } from '@vue-flow/background'
import { Controls } from '@vue-flow/controls'
import {
  VueFlow,
  type Connection,
  type EdgeMouseEvent,
  type NodeDragEvent,
  type NodeMouseEvent,
  type VueFlowStore
} from '@vue-flow/core'
import {
  DEFAULT_STORY_EVENT_DIMENSIONS,
  type StoryDimensions,
  type StoryPosition
} from '../../../shared/story.schemas'
import ChainControls from './ChainControls.vue'
import StoryEventNode from './StoryEventNode.vue'
import { useStoryBoardStore } from '../stores/story-board.store'

const EVENT_PLACEMENT_MARGIN = 24
const storyBoardStore = useStoryBoardStore()
const vueFlowStore = ref<VueFlowStore | null>(null)
const {
  activeProject,
  isLoading,
  selectedConnectorId,
  vueFlowEdges,
  vueFlowNodes,
  warningMessage
} = storeToRefs(storyBoardStore)

function onConnect(connection: Connection): void {
  storyBoardStore.createConnector(connection.source, connection.target)
}

function createEventNearVisibleTopLeft(): void {
  storyBoardStore.createEvent(undefined, getAvailableVisiblePosition())
}

function onNodeDragStop({ node }: NodeDragEvent): void {
  storyBoardStore.updateEventPosition(node.id, node.position)
}

function onNodeClick({ node }: NodeMouseEvent): void {
  storyBoardStore.selectEvent(node.id)
}

function onEdgeClick({ edge }: EdgeMouseEvent): void {
  storyBoardStore.selectConnector(edge.id)
}

function onPaneReady(pane: VueFlowStore): void {
  vueFlowStore.value = pane
}

function getAvailableVisiblePosition(): StoryPosition | undefined {
  const pane = vueFlowStore.value
  if (!pane) {
    return undefined
  }

  const viewport = pane.getViewport()
  const zoom = viewport.zoom || 1
  const margin = EVENT_PLACEMENT_MARGIN / zoom
  const dimensions = pane.dimensions
  const bounds = {
    left: -viewport.x / zoom,
    top: -viewport.y / zoom,
    right: (-viewport.x + dimensions.width) / zoom,
    bottom: (-viewport.y + dimensions.height) / zoom
  }
  return findAvailablePosition({
    x: Math.round(bounds.left + margin),
    y: Math.round(bounds.top + margin)
  }, bounds, margin)
}

function findAvailablePosition(
  start: StoryPosition,
  bounds: { left: number; top: number; right: number; bottom: number },
  gap: number
): StoryPosition {
  const size = DEFAULT_STORY_EVENT_DIMENSIONS
  const maxX = Math.max(start.x, bounds.right - size.width - gap)
  const maxY = Math.max(start.y, bounds.bottom - size.height - gap)
  const xStep = size.width + gap
  const yStep = size.height + gap

  for (let y = start.y; y <= maxY; y += yStep) {
    for (let x = start.x; x <= maxX; x += xStep) {
      const candidate = { x: Math.round(x), y: Math.round(y) }
      if (!intersectsAnyEvent(candidate, size)) {
        return candidate
      }
    }
  }

  return start
}

function intersectsAnyEvent(position: StoryPosition, dimensions: StoryDimensions): boolean {
  return storyBoardStore.events.some((event) => rectanglesOverlap(
    { position, dimensions },
    { position: event.position, dimensions: event.dimensions ?? DEFAULT_STORY_EVENT_DIMENSIONS }
  ))
}

function rectanglesOverlap(
  left: { position: StoryPosition; dimensions: StoryDimensions },
  right: { position: StoryPosition; dimensions: StoryDimensions }
): boolean {
  return left.position.x < right.position.x + right.dimensions.width &&
    left.position.x + left.dimensions.width > right.position.x &&
    left.position.y < right.position.y + right.dimensions.height &&
    left.position.y + left.dimensions.height > right.position.y
}
</script>

<template>
  <div class="flex h-full min-h-0 flex-col gap-3">
    <ChainControls @create-event="createEventNearVisibleTopLeft" />
    <div
      v-if="warningMessage"
      class="flex items-center justify-between rounded-lg border border-amber-400/40 bg-amber-400/10 px-3 py-2 text-xs text-amber-100"
    >
      <span>{{ warningMessage }}</span>
      <button type="button" class="ml-3 font-bold" @click="storyBoardStore.clearWarning()">×</button>
    </div>
    <div class="relative min-h-[32rem] flex-1 overflow-hidden rounded-xl border border-slate-700 bg-slate-950/60">
      <VueFlow
        v-if="activeProject && !isLoading"
        :key="activeProject.id"
        :nodes="vueFlowNodes"
        :edges="vueFlowEdges"
        :fit-view-on-init="true"
        :fit-view-on-init-options="{ padding: 0.18, maxZoom: 1 }"
        :min-zoom="0.35"
        :max-zoom="1.6"
        @pane-ready="onPaneReady"
        @connect="onConnect"
        @node-drag-stop="onNodeDragStop"
        @node-click="onNodeClick"
        @edge-click="onEdgeClick"
      >
        <template #node-storyEvent="nodeProps">
          <StoryEventNode v-bind="nodeProps" />
        </template>
        <Background pattern-color="#334155" :gap="24" />
        <Controls />
      </VueFlow>
      <button
        v-if="selectedConnectorId"
        type="button"
        class="absolute right-3 top-3 z-10 rounded-md bg-rose-500 px-3 py-2 text-xs font-bold text-white shadow-lg hover:bg-rose-400"
        @click="storyBoardStore.deleteConnector(selectedConnectorId)"
      >
        Delete connector
      </button>
    </div>
  </div>
</template>
