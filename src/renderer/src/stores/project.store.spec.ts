import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { StoryBoard, StoryProject } from '../../../shared/story.schemas'
import { useProjectStore } from './project.store'
import { useStoryBoardStore } from './story-board.store'

const timestamp = '2026-01-01T00:00:00.000Z'
const firstProject: StoryProject = { id: 'project-1', name: 'First', createdAt: timestamp, updatedAt: timestamp }
const secondProject: StoryProject = { id: 'project-2', name: 'Second', createdAt: timestamp, updatedAt: timestamp }

function projectBoard(project: StoryProject, suffix: string): StoryBoard {
  const chainId = `chain-${suffix}`
  return {
    project,
    chains: [{
      id: chainId,
      projectId: project.id,
      name: `Chain ${suffix}`,
      order: 0,
      createdAt: timestamp,
      updatedAt: timestamp
    }],
    events: [{
      id: `event-${suffix}`,
      chainId,
      title: `Event ${suffix}`,
      text: `Preview ${suffix}`,
      position: { x: 0, y: 0 },
      createdAt: timestamp,
      updatedAt: timestamp
    }],
    connectors: []
  }
}

describe('useProjectStore', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    window.storyApi = {
    onTextMenuRequested: vi.fn(() => vi.fn()),
    showTextMenu: vi.fn().mockResolvedValue(null),
      exportProject: vi.fn().mockResolvedValue(true), importProject: vi.fn().mockResolvedValue(null), exportStory: vi.fn().mockResolvedValue(true),
      getAppInfo: vi.fn(),
      databaseHealthCheck: vi.fn(),
      listProjects: vi.fn().mockResolvedValue([firstProject, secondProject]),
      createProject: vi.fn(),
      renameProject: vi.fn(),
      deleteProject: vi.fn().mockResolvedValue(undefined),
      loadProjectBoard: vi.fn().mockImplementation(async (projectId: string): Promise<StoryBoard> =>
        projectId === firstProject.id
          ? projectBoard(firstProject, 'first')
          : projectBoard(secondProject, 'second')
      ),
      saveProjectBoard: vi.fn(),
      getLastOpenedProjectId: vi.fn().mockResolvedValue(null),
      setLastOpenedProjectId: vi.fn().mockResolvedValue(undefined),
      setWindowCloseGuard: vi.fn(),
      onWindowCloseRequested: vi.fn().mockReturnValue(() => undefined),
      confirmWindowClose: vi.fn()
    }
  })

  it('clears the previous board and preview when switching projects', async () => {
    const projectStore = useProjectStore()
    const boardStore = useStoryBoardStore()
    await projectStore.loadProjects()

    await projectStore.openProject(firstProject.id)
    expect(boardStore.events.map((event) => event.id)).toEqual(['event-first'])
    expect(boardStore.generatedStoryPreview[0]?.paragraphs).toEqual(['Preview first'])

    await projectStore.openProject(secondProject.id)
    expect(boardStore.events.map((event) => event.id)).toEqual(['event-second'])
    expect(boardStore.generatedStoryPreview[0]?.paragraphs).toEqual(['Preview second'])
    expect(boardStore.events.some((event) => event.id === 'event-first')).toBe(false)
  })

  it('opens another project after deleting the active project', async () => {
    const projectStore = useProjectStore()
    const boardStore = useStoryBoardStore()
    await projectStore.loadProjects()
    await projectStore.openProject(secondProject.id)

    await projectStore.deleteProject(secondProject.id)

    expect(window.storyApi.deleteProject).toHaveBeenCalledWith(secondProject.id)
    expect(projectStore.activeProjectId).toBe(firstProject.id)
    expect(boardStore.activeProject?.id).toBe(firstProject.id)
  })
})
