<script setup lang="ts">
import { onMounted } from 'vue'
import { storeToRefs } from 'pinia'
import WorkspaceView from './views/WorkspaceView.vue'
import ProjectControls from './components/ProjectControls.vue'
import WindowCloseGuard from './components/WindowCloseGuard.vue'
import { useAppStore } from './stores/app.store'
import { useProjectStore } from './stores/project.store'
import { useStoryBoardStore } from './stores/story-board.store'

const appStore = useAppStore()
const projectStore = useProjectStore()
const storyBoardStore = useStoryBoardStore()
const { appName, databaseHealth, versionLabel } = storeToRefs(appStore)
const { activeProject, error: projectError } = storeToRefs(projectStore)
const { boardHasWarnings, error, isDirty, isLoading, isSaving, lastSavedAt } = storeToRefs(storyBoardStore)

onMounted(() => {
  void appStore.initialize()
  void projectStore.initializeProjects()
})
</script>

<template>
  <div class="flex h-dvh flex-col overflow-hidden bg-slate-900 text-slate-100">
    <WindowCloseGuard />
    <header class="flex shrink-0 flex-wrap items-center justify-between gap-4 border-b border-slate-700 bg-slate-950 px-6 py-4 shadow-lg">
      <div>
        <h1 class="text-2xl font-bold tracking-tight text-white">{{ appName }}</h1>
        <p class="text-xs text-slate-400">
          {{ activeProject?.name ?? 'Loading project…' }} · {{ versionLabel }}
        </p>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <ProjectControls />
        <span v-if="isDirty" class="rounded-full border border-amber-400/40 bg-amber-400/10 px-3 py-1 text-xs text-amber-200">
          Unsaved changes
        </span>
        <span v-if="boardHasWarnings" class="rounded-full border border-amber-400/40 bg-amber-400/10 px-3 py-1 text-xs text-amber-200">
          Board has warnings
        </span>
        <span v-if="projectError || error" class="max-w-72 truncate rounded-full border border-rose-500/40 bg-rose-500/10 px-3 py-1 text-xs text-rose-300">
          {{ projectError ?? error }}
        </span>
        <span
          class="rounded-full border px-3 py-1 text-xs font-semibold"
          :class="databaseHealth.ok
            ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
            : 'border-rose-500/40 bg-rose-500/10 text-rose-300'"
        >
          {{ databaseHealth.message }}
        </span>
        <span v-if="lastSavedAt" class="text-[11px] text-slate-500">Saved</span>
        <button
          type="button"
          class="rounded-md bg-amber-300 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-200 disabled:opacity-50"
          :disabled="isLoading || isSaving"
          @click="storyBoardStore.saveBoard()"
        >
          {{ isSaving ? 'Saving…' : isLoading ? 'Loading…' : 'Save' }}
        </button>
      </div>
    </header>

    <WorkspaceView />
  </div>
</template>
