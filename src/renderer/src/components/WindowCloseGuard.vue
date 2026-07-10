<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import UnsavedChangesDialog from './UnsavedChangesDialog.vue'
import { useStoryBoardStore } from '../stores/story-board.store'

const storyBoardStore = useStoryBoardStore()
const { isDirty } = storeToRefs(storyBoardStore)
const dialogOpen = ref(false)
let removeCloseListener: (() => void) | undefined

watch(isDirty, (dirty) => window.storyApi.setWindowCloseGuard(dirty), { immediate: true })

onMounted(() => {
  removeCloseListener = window.storyApi.onWindowCloseRequested(() => {
    dialogOpen.value = true
  })
})

onBeforeUnmount(() => {
  removeCloseListener?.()
  window.storyApi.setWindowCloseGuard(false)
})

async function saveAndClose(): Promise<void> {
  const saved = await storyBoardStore.saveBoard()
  if (saved) {
    window.storyApi.confirmWindowClose()
  }
}

function discardAndClose(): void {
  window.storyApi.confirmWindowClose()
}
</script>

<template>
  <UnsavedChangesDialog
    :open="dialogOpen"
    title="Save changes before closing?"
    message="The current project contains unsaved changes. Save them, discard them, or keep Lynch open."
    @cancel="dialogOpen = false"
    @discard="discardAndClose"
    @save="saveAndClose"
  />
</template>
