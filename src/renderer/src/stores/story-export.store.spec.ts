import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useStoryBoardStore } from './story-board.store'
import { createExportOptions } from '../../../shared/story-export.mapper'
import { ExportMode, ExportPurpose } from '../../../shared/story-export.models'
import { createExportTestBoard } from '../../../shared/testing/story-export.fixture'

beforeEach(() => { setActivePinia(createPinia()) })

describe('story export orchestration', () => {
  it('captures current unsaved content, prevents concurrent export, and preserves dirty state', async () => {
    const board = createExportTestBoard()
    const exportStory = vi.fn<Window['storyApi']['exportStory']>()
    let finish: ((value: boolean) => void) | undefined
    exportStory.mockImplementation(() => new Promise<boolean>((resolve) => { finish = resolve }))
    vi.stubGlobal('storyApi', { loadProjectBoard: vi.fn().mockResolvedValue(board), exportStory })
    const store = useStoryBoardStore()
    await store.loadBoard(board.project.id)
    store.updateEventText('first', 'Unsaved content')
    const options = createExportOptions(ExportMode.full, 'Story', ExportPurpose.editing)
    const pending = store.exportStory(options)
    expect(store.isExporting).toBe(true)
    expect(await store.exportStory(options)).toBe(false)
    store.updateEventText('first', 'Newer edit')
    expect(exportStory.mock.calls[0]?.[0].events.find((event) => event.id === 'first')?.text).toBe('Unsaved content')
    finish?.(true)
    expect(await pending).toBe(true)
    expect(exportStory).toHaveBeenCalledOnce()
    expect(store.isExporting).toBe(false)
    expect(store.isDirty).toBe(true)
    vi.unstubAllGlobals()
  })

  it('surfaces errors and releases the busy flag without saving the board', async () => {
    const board = createExportTestBoard()
    const saveProjectBoard = vi.fn()
    vi.stubGlobal('storyApi', { loadProjectBoard: vi.fn().mockResolvedValue(board), exportStory: vi.fn().mockRejectedValue(new Error('Access denied')), saveProjectBoard })
    const store = useStoryBoardStore()
    await store.loadBoard(board.project.id)
    expect(await store.exportStory(createExportOptions(ExportMode.full, 'Story', ExportPurpose.editing))).toBe(false)
    expect(store.error).toBe('Access denied')
    expect(store.isExporting).toBe(false)
    expect(saveProjectBoard).not.toHaveBeenCalled()
    vi.unstubAllGlobals()
  })
})
