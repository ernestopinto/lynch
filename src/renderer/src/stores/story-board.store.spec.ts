import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { StoryBoard } from '../../../shared/story.schemas'
import { StoryChainWarningType } from '../../../shared/story.schemas'
import { useStoryBoardStore } from './story-board.store'

describe('useStoryBoardStore', () => {
  const project = {
    id: 'project-1',
    name: 'Demo Story',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z'
  }

  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('initializes and saves cloneable demo data when SQLite is empty', async () => {
    const saveStoryBoard = vi.fn().mockImplementation(async (board: StoryBoard): Promise<void> => {
      structuredClone(board)
    })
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
      saveProjectBoard: saveStoryBoard,
      getLastOpenedProjectId: vi.fn(),
      setLastOpenedProjectId: vi.fn(),
      setWindowCloseGuard: vi.fn(),
      onWindowCloseRequested: vi.fn().mockReturnValue(() => undefined),
      confirmWindowClose: vi.fn()
    }
    const store = useStoryBoardStore()

    await store.loadBoard(project.id, true)

    expect(store.chains).toHaveLength(2)
    expect(store.events).toHaveLength(5)
    expect(store.connectors).toHaveLength(3)
    expect(saveStoryBoard).toHaveBeenCalledOnce()
    expect(store.error).toBeNull()
  })

  it('marks board edits as dirty and clears the flag after saving', async () => {
    const saveProjectBoard = vi.fn().mockResolvedValue(undefined)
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
      saveProjectBoard,
      getLastOpenedProjectId: vi.fn(),
      setLastOpenedProjectId: vi.fn(),
      setWindowCloseGuard: vi.fn(),
      onWindowCloseRequested: vi.fn().mockReturnValue(() => undefined),
      confirmWindowClose: vi.fn()
    }
    const store = useStoryBoardStore()
    await store.loadBoard(project.id)
    store.createChain('New chain')

    expect(store.isDirty).toBe(true)
    expect(await store.saveBoard()).toBe(true)
    expect(store.isDirty).toBe(false)
    expect(saveProjectBoard).toHaveBeenCalledOnce()
  })

  it('places newly created chains at the end of the chain list', async () => {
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
      saveProjectBoard: vi.fn(),
      getLastOpenedProjectId: vi.fn(),
      setLastOpenedProjectId: vi.fn(),
      setWindowCloseGuard: vi.fn(),
      onWindowCloseRequested: vi.fn().mockReturnValue(() => undefined),
      confirmWindowClose: vi.fn()
    }
    const store = useStoryBoardStore()
    await store.loadBoard(project.id)
    const firstChain = store.createChain('First chain')
    const secondChain = store.createChain('Second chain')

    expect(store.chains[0]?.id).toBe(firstChain?.id)
    expect(store.chains[0]?.order).toBe(0)
    expect(store.chains[1]?.id).toBe(secondChain?.id)
    expect(store.chains[1]?.order).toBe(1)
    expect(store.selectedChainId).toBe(secondChain?.id)
  })

  it('reorders chains and updates the generated preview order', async () => {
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
      saveProjectBoard: vi.fn(),
      getLastOpenedProjectId: vi.fn(),
      setLastOpenedProjectId: vi.fn(),
      setWindowCloseGuard: vi.fn(),
      onWindowCloseRequested: vi.fn().mockReturnValue(() => undefined),
      confirmWindowClose: vi.fn()
    }
    const store = useStoryBoardStore()
    await store.loadBoard(project.id)
    const firstChain = store.createChain('First chain')
    const secondChain = store.createChain('Second chain')
    const thirdChain = store.createChain('Third chain')

    store.moveChain(thirdChain?.id ?? '', firstChain?.id ?? '')

    expect(store.chains.map((chain) => chain.id)).toEqual([
      thirdChain?.id,
      firstChain?.id,
      secondChain?.id
    ])
    expect(store.chains.map((chain) => chain.order)).toEqual([0, 1, 2])
    expect(store.generatedStoryPreview.map((section) => section.chain.id)).toEqual([
      thirdChain?.id,
      firstChain?.id,
      secondChain?.id
    ])
    expect(store.isDirty).toBe(true)
  })

  it('deletes a chain with its events and connectors', async () => {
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
      saveProjectBoard: vi.fn(),
      getLastOpenedProjectId: vi.fn(),
      setLastOpenedProjectId: vi.fn(),
      setWindowCloseGuard: vi.fn(),
      onWindowCloseRequested: vi.fn().mockReturnValue(() => undefined),
      confirmWindowClose: vi.fn()
    }
    const store = useStoryBoardStore()
    await store.loadBoard(project.id)
    const removedChain = store.createChain('Removed chain')
    const remainingChain = store.createChain('Remaining chain')
    const removedFirstEvent = store.createEvent(removedChain?.id)
    const removedSecondEvent = store.createEvent(removedChain?.id)
    store.createEvent(remainingChain?.id)
    store.selectChain(removedChain?.id ?? '')

    store.deleteChain(removedChain?.id ?? '')

    expect(store.chains.map((chain) => chain.id)).toEqual([remainingChain?.id])
    expect(store.chains[0]?.order).toBe(0)
    expect(store.events.some((event) => event.chainId === removedChain?.id)).toBe(false)
    expect(store.connectors.some((connector) =>
      connector.sourceEventId === removedFirstEvent?.id ||
      connector.targetEventId === removedSecondEvent?.id
    )).toBe(false)
    expect(store.selectedChainId).toBe(remainingChain?.id)
    expect(store.isDirty).toBe(true)
  })

  it('places new events at an explicit position and appends them to the chain path', async () => {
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
      saveProjectBoard: vi.fn(),
      getLastOpenedProjectId: vi.fn(),
      setLastOpenedProjectId: vi.fn(),
      setWindowCloseGuard: vi.fn(),
      onWindowCloseRequested: vi.fn().mockReturnValue(() => undefined),
      confirmWindowClose: vi.fn()
    }
    const store = useStoryBoardStore()
    await store.loadBoard(project.id)
    const chain = store.createChain('Main chain')
    const firstEvent = store.createEvent(chain?.id, { x: -240, y: 80 })
    const secondEvent = store.createEvent(chain?.id, { x: 24, y: 80 })

    expect(firstEvent?.position).toEqual({ x: -240, y: 80 })
    expect(secondEvent?.position).toEqual({ x: 24, y: 80 })
    expect(store.connectors).toHaveLength(1)
    expect(store.connectors[0]?.sourceEventId).toBe(firstEvent?.id)
    expect(store.connectors[0]?.targetEventId).toBe(secondEvent?.id)
    expect(store.boardWarnings.some((warning) =>
      warning.type === StoryChainWarningType.multipleStartEvents ||
      warning.type === StoryChainWarningType.disconnectedEvents
    )).toBe(false)
  })

  it('normalizes loaded chains with unconnected sequential events', async () => {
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
      loadProjectBoard: vi.fn().mockResolvedValue({
        project,
        chains: [{
          id: 'chain',
          projectId: project.id,
          name: 'Chain',
          order: 0,
          createdAt: project.createdAt,
          updatedAt: project.updatedAt
        }],
        events: [
          {
            id: 'event-a',
            chainId: 'chain',
            title: 'A',
            text: 'A',
            position: { x: 0, y: 0 },
            createdAt: '2026-01-01T00:00:01.000Z',
            updatedAt: project.updatedAt
          },
          {
            id: 'event-b',
            chainId: 'chain',
            title: 'B',
            text: 'B',
            position: { x: 300, y: 0 },
            createdAt: '2026-01-01T00:00:02.000Z',
            updatedAt: project.updatedAt
          }
        ],
        connectors: []
      }),
      saveProjectBoard: vi.fn(),
      getLastOpenedProjectId: vi.fn(),
      setLastOpenedProjectId: vi.fn(),
      setWindowCloseGuard: vi.fn(),
      onWindowCloseRequested: vi.fn().mockReturnValue(() => undefined),
      confirmWindowClose: vi.fn()
    }
    const store = useStoryBoardStore()
    await store.loadBoard(project.id)

    expect(store.connectors).toHaveLength(1)
    expect(store.connectors[0]?.sourceEventId).toBe('event-a')
    expect(store.connectors[0]?.targetEventId).toBe('event-b')
    expect(store.isDirty).toBe(true)
    expect(store.boardWarnings.some((warning) =>
      warning.type === StoryChainWarningType.multipleStartEvents ||
      warning.type === StoryChainWarningType.disconnectedEvents
    )).toBe(false)
  })

  it('maps saved positions without sharing mutable objects with Vue Flow', async () => {
    const savedPosition = { x: -863, y: -2324 }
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
      loadProjectBoard: vi.fn().mockResolvedValue({
        project,
        chains: [{
          id: 'chain',
          projectId: project.id,
          name: 'Chain',
          order: 0,
          createdAt: project.createdAt,
          updatedAt: project.updatedAt
        }],
        events: [{
          id: 'event',
          chainId: 'chain',
          title: 'Event',
          text: 'Text',
          position: savedPosition,
          createdAt: project.createdAt,
          updatedAt: project.updatedAt
        }],
        connectors: []
      }),
      saveProjectBoard: vi.fn(),
      getLastOpenedProjectId: vi.fn(),
      setLastOpenedProjectId: vi.fn(),
      setWindowCloseGuard: vi.fn(),
      onWindowCloseRequested: vi.fn().mockReturnValue(() => undefined),
      confirmWindowClose: vi.fn()
    }
    const store = useStoryBoardStore()
    await store.loadBoard(project.id)

    expect(store.vueFlowNodes[0]?.position).toEqual(savedPosition)
    expect(store.vueFlowNodes[0]?.position).not.toBe(store.events[0]?.position)
  })
})
