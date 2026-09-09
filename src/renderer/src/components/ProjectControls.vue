<script setup lang="ts">
import { ref } from 'vue'
import { storeToRefs } from 'pinia'
import DeleteProjectDialog from './DeleteProjectDialog.vue'
import ProjectNameDialog from './ProjectNameDialog.vue'
import UnsavedChangesDialog from './UnsavedChangesDialog.vue'
import { useProjectStore } from '../stores/project.store'
import { useStoryBoardStore } from '../stores/story-board.store'

const PendingProjectActionType = {
  create: 'create',
  import: 'import',
  open: 'open'
} as const

type PendingProjectAction =
  | { type: typeof PendingProjectActionType.import }
  | { type: typeof PendingProjectActionType.create; name: string }
  | { type: typeof PendingProjectActionType.open; projectId: string }

const projectStore = useProjectStore()
const storyBoardStore = useStoryBoardStore()
const { activeProject, activeProjectId, isLoading, projects } = storeToRefs(projectStore)
const createDialogOpen = ref(false)
const renameDialogOpen = ref(false)
const deleteDialogOpen = ref(false)
const unsavedDialogOpen = ref(false)
const pendingAction = ref<PendingProjectAction | null>(null)

function onProjectChange(domEvent: Event): void {
  if (!(domEvent.currentTarget instanceof HTMLSelectElement)) {
    return
  }
  const projectId = domEvent.currentTarget.value
  domEvent.currentTarget.value = activeProjectId.value ?? ''
  if (projectId && projectId !== activeProjectId.value) {
    queueProjectAction({ type: PendingProjectActionType.open, projectId })
  }
}

function submitCreateProject(name: string): void {
  createDialogOpen.value = false
  queueProjectAction({ type: PendingProjectActionType.create, name })
}

function submitRenameProject(name: string): void {
  renameDialogOpen.value = false
  if (activeProject.value) {
    void projectStore.renameProject(activeProject.value.id, name)
  }
}

function confirmDeleteProject(): void {
  deleteDialogOpen.value = false
  if (activeProject.value) {
    void projectStore.deleteProject(activeProject.value.id)
  }
}

function queueProjectAction(action: PendingProjectAction): void {
  if (storyBoardStore.isDirty) {
    pendingAction.value = action
    unsavedDialogOpen.value = true
    return
  }
  void executeProjectAction(action)
}

async function saveAndContinue(): Promise<void> {
  const saved = await storyBoardStore.saveBoard()
  if (saved) {
    await continuePendingAction()
  }
}

async function discardAndContinue(): Promise<void> {
  await continuePendingAction()
}

function cancelPendingAction(): void {
  unsavedDialogOpen.value = false
  pendingAction.value = null
}

async function continuePendingAction(): Promise<void> {
  const action = pendingAction.value
  unsavedDialogOpen.value = false
  pendingAction.value = null
  if (action) {
    await executeProjectAction(action)
  }
}

async function executeProjectAction(action: PendingProjectAction): Promise<void> {
  if (action.type === PendingProjectActionType.create) {
    await projectStore.createProject(action.name)
  } else if (action.type === PendingProjectActionType.import) {
    await projectStore.importProject()
  } else {
    await projectStore.openProject(action.projectId)
  }
}
</script>

<template>
  <fieldset class="flex flex-wrap items-center gap-2" :disabled="isLoading" aria-label="Project controls">
    <select
      :value="activeProjectId ?? ''"
      class="max-w-52 rounded-md border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white outline-none focus:border-amber-300"
      aria-label="Open project"
      :disabled="isLoading"
      @change="onProjectChange"
    >
      <option v-for="project in projects" :key="project.id" :value="project.id">
        {{ project.name }}
      </option>
    </select>
    <button type="button" class="rounded-md border border-slate-700 px-2.5 py-2 text-xs hover:bg-slate-800" @click="createDialogOpen = true">
      New
    </button>
    <button type="button" class="rounded-md border border-slate-700 px-2.5 py-2 text-xs hover:bg-slate-800" :disabled="!activeProject" @click="renameDialogOpen = true">
      Rename
    </button>
    <button type="button" class="rounded-md border border-rose-500/50 px-2.5 py-2 text-xs text-rose-300 hover:bg-rose-500/10" :disabled="!activeProject" @click="deleteDialogOpen = true">
      Delete
    </button>
    <button type="button" class="rounded-md border border-slate-700 px-2.5 py-2 text-xs hover:bg-slate-800 disabled:opacity-50" :disabled="!activeProject" @click="projectStore.exportProject()">
      Export project
    </button>
    <button type="button" class="rounded-md border border-slate-700 px-2.5 py-2 text-xs hover:bg-slate-800 disabled:opacity-50" @click="queueProjectAction({ type: PendingProjectActionType.import })">
      Import project
    </button>
  </fieldset>

  <ProjectNameDialog
    :open="createDialogOpen"
    title="New project"
    initial-value="New Project"
    submit-label="Create project"
    @close="createDialogOpen = false"
    @submit="submitCreateProject"
  />
  <ProjectNameDialog
    :open="renameDialogOpen"
    title="Rename project"
    :initial-value="activeProject?.name ?? ''"
    submit-label="Rename project"
    @close="renameDialogOpen = false"
    @submit="submitRenameProject"
  />
  <UnsavedChangesDialog
    :open="unsavedDialogOpen"
    @cancel="cancelPendingAction"
    @discard="discardAndContinue"
    @save="saveAndContinue"
  />
  <DeleteProjectDialog
    :open="deleteDialogOpen"
    :project-name="activeProject?.name ?? ''"
    @cancel="deleteDialogOpen = false"
    @confirm="confirmDeleteProject"
  />
</template>
