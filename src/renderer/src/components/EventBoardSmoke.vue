<script setup lang="ts">
import { Background } from '@vue-flow/background'
import { Controls } from '@vue-flow/controls'
import { MarkerType, Position, VueFlow, type Edge, type Node } from '@vue-flow/core'

const nodes: Node[] = [
  {
    id: 'opening',
    position: { x: 70, y: 45 },
    data: { label: 'Opening event' },
    sourcePosition: Position.Bottom,
    targetPosition: Position.Top,
    class: 'story-node'
  },
  {
    id: 'discovery',
    position: { x: 280, y: 165 },
    data: { label: 'A clue appears' },
    sourcePosition: Position.Bottom,
    targetPosition: Position.Top,
    class: 'story-node'
  },
  {
    id: 'decision',
    position: { x: 120, y: 285 },
    data: { label: 'A choice is made' },
    sourcePosition: Position.Bottom,
    targetPosition: Position.Top,
    class: 'story-node'
  }
]

const edges: Edge[] = [
  { id: 'opening-discovery', source: 'opening', target: 'discovery', markerEnd: MarkerType.ArrowClosed },
  { id: 'discovery-decision', source: 'discovery', target: 'decision', markerEnd: MarkerType.ArrowClosed }
]
</script>

<template>
  <div class="h-full min-h-80 overflow-hidden rounded-xl border border-slate-700 bg-slate-950/60">
    <VueFlow :nodes="nodes" :edges="edges" :fit-view-on-init="true" :min-zoom="0.5" :max-zoom="1.5">
      <Background pattern-color="#334155" :gap="24" />
      <Controls />
    </VueFlow>
  </div>
</template>
