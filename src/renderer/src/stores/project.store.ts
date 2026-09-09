import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import type { StoryProject } from '../../../shared/story.schemas'
import { useStoryBoardStore } from './story-board.store'

export const useProjectStore = defineStore('projects', () => {
  const projects = ref<StoryProject[]>([])
  const activeProjectId = ref<string | null>(null)
  const isLoading = ref(false)
  const error = ref<string | null>(null)
  const activeProject = computed<StoryProject | null>(() =>
    projects.value.find((project) => project.id === activeProjectId.value) ?? null
  )

  async function exportProject(): Promise<void> {
    if (isLoading.value || !activeProject.value) return
    isLoading.value = true
    error.value = null
    try {
      await window.storyApi.exportProject(useStoryBoardStore().createBoardSnapshot())
    } catch (transferError: unknown) {
      error.value = toErrorMessage(transferError, 'Unable to export the project')
    } finally {
      isLoading.value = false
    }
  }

  async function importProject(): Promise<void> {
    if (isLoading.value) return
    isLoading.value = true
    error.value = null
    try {
      const project = await window.storyApi.importProject()
      if (!project) return
      const index = projects.value.findIndex((existing) => existing.id === project.id)
      if (index >= 0) projects.value[index] = project
      else projects.value.push(project)
      await openProject(project.id)
    } catch (transferError: unknown) {
      error.value = toErrorMessage(transferError, 'Unable to import the project')
    } finally {
      isLoading.value = false
    }
  }

  async function loadProjects(): Promise<void> {
    isLoading.value = true
    error.value = null
    try {
      projects.value = await window.storyApi.listProjects()
    } catch (loadError: unknown) {
      error.value = toErrorMessage(loadError, 'Unable to load projects')
    } finally {
      isLoading.value = false
    }
  }

  async function initializeProjects(): Promise<void> {
    await loadProjects()
    if (error.value) {
      return
    }

    if (projects.value.length === 0) {
      const demoProject = await createProjectRecord('Demo Story')
      if (demoProject) {
        await openProject(demoProject.id, true)
      }
      return
    }

    const rememberedProjectId = await window.storyApi.getLastOpenedProjectId()
    const projectToOpen = projects.value.find((project) => project.id === rememberedProjectId)
      ?? projects.value[0]
    if (projectToOpen) {
      await openProject(projectToOpen.id)
    }
  }

  async function createProject(name: string): Promise<StoryProject | null> {
    const project = await createProjectRecord(name)
    if (project) {
      await openProject(project.id)
    }
    return project
  }

  async function renameProject(projectId: string, name: string): Promise<void> {
    error.value = null
    try {
      const renamedProject = await window.storyApi.renameProject(projectId, name)
      const index = projects.value.findIndex((project) => project.id === projectId)
      if (index >= 0) {
        projects.value[index] = renamedProject
      }
      useStoryBoardStore().updateActiveProject(renamedProject)
    } catch (renameError: unknown) {
      error.value = toErrorMessage(renameError, 'Unable to rename the project')
    }
  }

  async function deleteProject(projectId: string): Promise<void> {
    error.value = null
    try {
      await window.storyApi.deleteProject(projectId)
      projects.value = projects.value.filter((project) => project.id !== projectId)

      if (activeProjectId.value !== projectId) {
        return
      }

      activeProjectId.value = null
      useStoryBoardStore().resetBoardState()
      const nextProject = projects.value[0] ?? await createProjectRecord('Untitled Project')
      if (nextProject) {
        await openProject(nextProject.id)
      }
    } catch (deleteError: unknown) {
      error.value = toErrorMessage(deleteError, 'Unable to delete the project')
    }
  }

  async function openProject(projectId: string, seedDemoData = false): Promise<void> {
    if (!projects.value.some((project) => project.id === projectId)) {
      error.value = 'Project not found.'
      return
    }

    error.value = null
    const storyBoardStore = useStoryBoardStore()
    storyBoardStore.resetBoardState()
    await storyBoardStore.loadBoard(projectId, seedDemoData)
    if (storyBoardStore.error) {
      error.value = storyBoardStore.error
      return
    }
    activeProjectId.value = projectId
    await rememberLastOpenedProject(projectId)
  }

  async function rememberLastOpenedProject(projectId: string): Promise<void> {
    await window.storyApi.setLastOpenedProjectId(projectId)
  }

  async function createProjectRecord(name: string): Promise<StoryProject | null> {
    error.value = null
    try {
      const project = await window.storyApi.createProject(name)
      projects.value.push(project)
      return project
    } catch (createError: unknown) {
      error.value = toErrorMessage(createError, 'Unable to create the project')
      return null
    }
  }

  return {
    projects,
    activeProjectId,
    activeProject,
    isLoading,
    error,
    loadProjects,
    exportProject,
    importProject,
    initializeProjects,
    createProject,
    renameProject,
    deleteProject,
    openProject,
    rememberLastOpenedProject
  }
})

function toErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback
}
