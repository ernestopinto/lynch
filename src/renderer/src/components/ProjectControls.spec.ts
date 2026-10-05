import { createPinia, setActivePinia } from 'pinia'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { nextTick } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { StoryBoard, StoryProject } from '../../../shared/story.schemas'
import ProjectControls from './ProjectControls.vue'
import { useProjectStore } from '../stores/project.store'
import { useStoryBoardStore } from '../stores/story-board.store'

const timestamp = '2026-01-01T00:00:00.000Z'
const firstProject: StoryProject = { id: 'first', name: 'First Project', createdAt: timestamp, updatedAt: timestamp }
const secondProject: StoryProject = { id: 'second', name: 'Second Project', createdAt: timestamp, updatedAt: timestamp }

function emptyBoard(project: StoryProject): StoryBoard {
  return { project, chains: [], events: [], connectors: [] }
}

describe('ProjectControls', () => {
  let wrapper: VueWrapper

  beforeEach(async () => {
    document.body.innerHTML = ''
    setActivePinia(createPinia())
    window.storyApi = {
    onTextMenuRequested: vi.fn(() => vi.fn()),
    showTextMenu: vi.fn().mockResolvedValue(null),
      exportProject: vi.fn().mockResolvedValue(true), importProject: vi.fn().mockResolvedValue(null), exportStory: vi.fn().mockResolvedValue(true),
      getAppInfo: vi.fn(),
      databaseHealthCheck: vi.fn(),
      listProjects: vi.fn().mockResolvedValue([firstProject, secondProject]),
      createProject: vi.fn().mockImplementation(async (name: string): Promise<StoryProject> => ({
        id: 'created', name, createdAt: timestamp, updatedAt: timestamp
      })),
      renameProject: vi.fn().mockImplementation(async (projectId: string, name: string): Promise<StoryProject> => ({
        id: projectId, name, createdAt: timestamp, updatedAt: timestamp
      })),
      deleteProject: vi.fn(),
      loadProjectBoard: vi.fn().mockImplementation(async (projectId: string): Promise<StoryBoard> => {
        if (projectId === secondProject.id) return emptyBoard(secondProject)
        if (projectId === 'created') {
          return emptyBoard({ id: 'created', name: 'Clean Project', createdAt: timestamp, updatedAt: timestamp })
        }
        return emptyBoard(firstProject)
      }),
      saveProjectBoard: vi.fn().mockResolvedValue(undefined),
      getLastOpenedProjectId: vi.fn().mockResolvedValue(null),
      setLastOpenedProjectId: vi.fn().mockResolvedValue(undefined),
      setWindowCloseGuard: vi.fn(),
      onWindowCloseRequested: vi.fn().mockReturnValue(() => undefined),
      confirmWindowClose: vi.fn()
    }
    const projectStore = useProjectStore()
    await projectStore.loadProjects()
    await projectStore.openProject(firstProject.id)
    wrapper = mount(ProjectControls, { attachTo: document.body })
  })

  afterEach(() => {
    wrapper.unmount()
    document.body.innerHTML = ''
  })

  it('exports current unsaved project content without saving it', async () => {
    useStoryBoardStore().createChain('Unsaved chain')
    await clickButton('Export project')
    await flushPromises()
    expect(window.storyApi.exportProject).toHaveBeenCalledWith(expect.objectContaining({ chains: [expect.objectContaining({ name: 'Unsaved chain' })] }))
    expect(window.storyApi.saveProjectBoard).not.toHaveBeenCalled()
    expect(useStoryBoardStore().isDirty).toBe(true)
  })

  it('keeps unsaved content when import is cancelled after choosing discard', async () => {
    useStoryBoardStore().createChain('Unsaved chain')
    await clickButton('Import project')
    expect(window.storyApi.importProject).not.toHaveBeenCalled()
    await clickButton('Don’t save')
    await flushPromises()
    expect(window.storyApi.importProject).toHaveBeenCalledOnce()
    expect(useStoryBoardStore().isDirty).toBe(true)
    expect(useStoryBoardStore().chains[0]?.name).toBe('Unsaved chain')
  })

  it('opens a successfully imported project', async () => {
    vi.mocked(window.storyApi.importProject).mockResolvedValue(secondProject)
    await clickButton('Import project')
    await flushPromises()
    expect(useProjectStore().activeProjectId).toBe(secondProject.id)
    expect(useStoryBoardStore().isDirty).toBe(false)
  })

  it('creates a named project from a modal and opens an empty canvas', async () => {
    await clickButton('New')
    submitNameDialog('Clean Project')
    await flushPromises()

    expect(window.storyApi.createProject).toHaveBeenCalledWith('Clean Project')
    expect(useProjectStore().activeProjectId).toBe('created')
    expect(useStoryBoardStore().chains).toEqual([])
  })

  it('renames the active project from a modal', async () => {
    await clickButton('Rename')
    submitNameDialog('Renamed Project')
    await flushPromises()

    expect(window.storyApi.renameProject).toHaveBeenCalledWith(firstProject.id, 'Renamed Project')
    expect(useProjectStore().activeProject?.name).toBe('Renamed Project')
  })

  it('asks about unsaved changes before switching projects and can discard them', async () => {
    useStoryBoardStore().createChain('Unsaved chain')
    await wrapper.get('select').setValue(secondProject.id)

    expect(document.body.textContent).toContain('Save changes before switching?')
    await clickButton('Don’t save')
    await flushPromises()

    expect(useProjectStore().activeProjectId).toBe(secondProject.id)
    expect(useStoryBoardStore().isDirty).toBe(false)
  })

  async function clickButton(label: string): Promise<void> {
    const element = Array.from(document.body.querySelectorAll('button'))
      .find((candidate) => candidate.textContent?.trim() === label)
    if (!(element instanceof HTMLButtonElement)) throw new Error(`Button not found: ${label}`)
    element.click()
    await nextTick()
  }

  function submitNameDialog(value: string): void {
    const element = document.body.querySelector<HTMLInputElement>('section[role="dialog"] input')
    if (!element) throw new Error('Dialog input not found')
    element.value = value
    element.dispatchEvent(new Event('input', { bubbles: true }))
    const form = element.closest('form')
    if (!form) throw new Error('Dialog form not found')
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
  }
})
