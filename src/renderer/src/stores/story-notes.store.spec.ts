import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, expect, it, vi } from 'vitest'
import type { StoryBoard } from '../../../shared/story.schemas'
import { useStoryBoardStore } from './story-board.store'

const timestamp = '2026-09-06T12:00:00.000Z'

beforeEach(() => {
  setActivePinia(createPinia())
})

it('keeps note edits pending and saves a detached snapshot only on project Save', async () => {
  const board: StoryBoard = {
    project: { id: 'project', name: 'Story', createdAt: timestamp, updatedAt: timestamp },
    chains: [{ id: 'chain', projectId: 'project', name: 'Chain', order: 0, createdAt: timestamp, updatedAt: timestamp }],
    events: [{ id: 'event', chainId: 'chain', title: '', text: 'Márcio', position: { x: 0, y: 0 }, createdAt: timestamp, updatedAt: timestamp }],
    connectors: []
  }
  const save = vi.fn().mockImplementation(async (snapshot: StoryBoard): Promise<void> => { structuredClone(snapshot) })
  window.storyApi = {
    onTextMenuRequested: vi.fn(() => vi.fn()),
    showTextMenu: vi.fn().mockResolvedValue(null),
    loadProjectBoard: vi.fn().mockResolvedValue(board), saveProjectBoard: save,
    getAppInfo: vi.fn(), databaseHealthCheck: vi.fn(), listProjects: vi.fn(),
    createProject: vi.fn(), renameProject: vi.fn(), deleteProject: vi.fn(),
    getLastOpenedProjectId: vi.fn(), setLastOpenedProjectId: vi.fn(), exportProject: vi.fn().mockResolvedValue(true), importProject: vi.fn().mockResolvedValue(null), exportStory: vi.fn(),
    setWindowCloseGuard: vi.fn(), onWindowCloseRequested: vi.fn(), confirmWindowClose: vi.fn()
  }
  const store = useStoryBoardStore()
  await store.loadBoard('project')
  const note = { id: 'note', from: 0, to: 6, text: 'Inspector', createdAt: timestamp, updatedAt: timestamp }
  store.updateEventContent('event', 'Márcio', [note])
  expect(store.isDirty).toBe(true)
  expect(save).not.toHaveBeenCalled()
  expect(store.generatedStoryPreview[0]?.paragraphs).toEqual(['Márcio'])

  expect(await store.saveBoard()).toBe(true)
  expect(store.isDirty).toBe(false)
  expect(save).toHaveBeenCalledOnce()
  const snapshot = save.mock.calls[0]?.[0] as StoryBoard
  expect(snapshot.events[0]?.notes).toEqual([note])

  store.updateEventContent('event', 'Márcio', [{ ...note, text: 'Updated' }])
  expect(snapshot.events[0]?.notes?.[0]?.text).toBe('Inspector')
  expect(store.isDirty).toBe(true)
  expect(save).toHaveBeenCalledOnce()
  store.updateEventContent('event', 'Márcio', [])
  expect(store.isDirty).toBe(true)
  expect(save).toHaveBeenCalledOnce()
})
