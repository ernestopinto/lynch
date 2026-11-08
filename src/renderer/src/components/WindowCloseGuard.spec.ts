import { createPinia, setActivePinia } from 'pinia'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import WindowCloseGuard from './WindowCloseGuard.vue'
import { useStoryBoardStore } from '../stores/story-board.store'

const project = {
  id: 'project',
  name: 'Project',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z'
}

describe('WindowCloseGuard', () => {
  let wrapper: VueWrapper
  let requestClose: (() => void) | undefined

  beforeEach(async () => {
    document.body.innerHTML = ''
    setActivePinia(createPinia())
    window.storyApi = {
    onTextMenuRequested: vi.fn(() => vi.fn()),
    showTextMenu: vi.fn().mockResolvedValue(null),
      exportProject: vi.fn().mockResolvedValue(true), importProject: vi.fn().mockResolvedValue(null), exportStory: vi.fn().mockResolvedValue(true),
      getAppInfo: vi.fn(),
      databaseHealthCheck: vi.fn(),
      listProjects: vi.fn(),
      createProject: vi.fn(),
      renameProject: vi.fn(),
      deleteProject: vi.fn(),
      loadProjectBoard: vi.fn().mockResolvedValue({ project, chains: [], events: [], connectors: [] }),
      saveProjectBoard: vi.fn().mockResolvedValue(undefined),
      getLastOpenedProjectId: vi.fn(),
      setLastOpenedProjectId: vi.fn(),
      setWindowCloseGuard: vi.fn(),
      onWindowCloseRequested: vi.fn().mockImplementation((callback: () => void): (() => void) => {
        requestClose = callback
        return () => { requestClose = undefined }
      }),
      confirmWindowClose: vi.fn()
    }
    const store = useStoryBoardStore()
    await store.loadBoard(project.id)
    store.createChain('Unsaved chain')
    wrapper = mount(WindowCloseGuard, { attachTo: document.body })
    await nextTick()
  })

  afterEach(() => {
    wrapper.unmount()
    document.body.innerHTML = ''
  })

  it('keeps the app open when closing is cancelled', async () => {
    requestClose?.()
    await nextTick()
    expect(document.body.textContent).toContain('Save changes before closing?')

    await clickButton('Cancel')

    expect(window.storyApi.confirmWindowClose).not.toHaveBeenCalled()
  })

  it('closes without saving when changes are discarded', async () => {
    requestClose?.()
    await nextTick()
    await clickButton('Don’t save')

    expect(window.storyApi.confirmWindowClose).toHaveBeenCalledOnce()
    expect(window.storyApi.saveProjectBoard).not.toHaveBeenCalled()
  })

  it('saves successfully before confirming the close', async () => {
    requestClose?.()
    await nextTick()
    await clickButton('Save and continue')
    await flushPromises()

    expect(window.storyApi.saveProjectBoard).toHaveBeenCalledOnce()
    expect(window.storyApi.confirmWindowClose).toHaveBeenCalledOnce()
  })

  async function clickButton(label: string): Promise<void> {
    const button = Array.from(document.body.querySelectorAll('button'))
      .find((candidate) => candidate.textContent?.trim() === label)
    if (!(button instanceof HTMLButtonElement)) throw new Error(`Button not found: ${label}`)
    button.click()
    await nextTick()
  }
})
