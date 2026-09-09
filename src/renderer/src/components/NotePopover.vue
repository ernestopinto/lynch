<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'

const props = defineProps<{
  anchor: () => DOMRect | null
  interactive?: boolean
}>()
const emit = defineEmits<{ dismiss: [] }>()
const element = ref<HTMLElement | null>(null)
const position = ref<Record<string, string>>({ visibility: 'hidden' })
let frame = 0

function updatePosition(): void {
  const bounds = props.anchor()
  const popup = element.value
  if (!bounds || !popup) {
    emit('dismiss')
    return
  }
  const width = popup.offsetWidth
  const height = popup.offsetHeight
  const left = Math.max(8, Math.min(bounds.left, window.innerWidth - width - 8))
  const preferredTop = bounds.top - height - 8
  const top = Math.max(8, Math.min(
    preferredTop >= 8 ? preferredTop : bounds.bottom + 8,
    window.innerHeight - height - 8
  ))
  position.value = { left: `${left}px`, top: `${top}px` }
  frame = requestAnimationFrame(updatePosition)
}

function onOutsidePointer(event: PointerEvent): void {
  if (props.interactive && event.target instanceof Node && !element.value?.contains(event.target)) {
    emit('dismiss')
  }
}

onMounted(() => {
  updatePosition()
  document.addEventListener('pointerdown', onOutsidePointer, true)
})
onBeforeUnmount(() => {
  cancelAnimationFrame(frame)
  document.removeEventListener('pointerdown', onOutsidePointer, true)
})
</script>

<template>
  <Teleport to="body">
    <div
      ref="element"
      class="note-popover nodrag nopan nowheel"
      :class="{ 'note-popover-tooltip': !interactive }"
      :style="position"
      @pointerdown.stop
      @wheel.stop
      @keydown.stop
      @contextmenu.stop.prevent
    >
      <slot />
    </div>
  </Teleport>
</template>
