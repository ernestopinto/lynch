// @vitest-environment node
import { writeFile } from 'node:fs/promises'
import { dialog, type BrowserWindow } from 'electron'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Packer } from 'docx'
import type { StoryBoard } from '../../shared/story.schemas'
import { createExportOptions } from '../../shared/story-export.mapper'
import { ExportMode, ExportPurpose } from '../../shared/story-export.models'
import { buildStoryDocument } from './story-document.mapper'
import { StoryExportService } from './story-export.service'

vi.mock('electron', () => ({ dialog: { showMessageBox: vi.fn(), showSaveDialog: vi.fn() } }))
vi.mock('node:fs/promises', () => ({ writeFile: vi.fn() }))
vi.mock('./story-document.mapper', () => ({ buildStoryDocument: vi.fn() }))
vi.mock('docx', () => ({ Packer: { toBuffer: vi.fn() } }))

const board: StoryBoard = {
  project: { id: 'project', name: 'Story', createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z' },
  chains: [], events: [], connectors: []
}
const window = {} as BrowserWindow
const service = new StoryExportService()

beforeEach(() => {
  vi.resetAllMocks()
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 10, 8, 17, 5, 32))
  vi.mocked(dialog.showSaveDialog).mockResolvedValue({ canceled: false, filePath: 'Story.docx' })
  vi.mocked(Packer.toBuffer).mockResolvedValue(Buffer.from('document'))
  vi.mocked(writeFile).mockResolvedValue(undefined)
})

afterEach(() => vi.useRealTimers())

describe('story export save', () => {
  it.each(Object.values(ExportMode))('passes selected settings to the document builder for %s without another confirmation', async (mode) => {
    const options = { ...createExportOptions(mode, 'Story', ExportPurpose.legacy), numberPages: true }
    await expect(service.export(board, window, options)).resolves.toBe(true)
    expect(dialog.showMessageBox).not.toHaveBeenCalled()
    expect(dialog.showSaveDialog).toHaveBeenCalledWith(window, expect.objectContaining({
      defaultPath: mode === ExportMode.titles ? 'Story-titles-2026-11-08_17-05-32.docx' : 'Story-2026-11-08_17-05-32.docx'
    }))
    expect(buildStoryDocument).toHaveBeenCalledWith(board, options)
    expect(writeFile).toHaveBeenCalledWith('Story.docx', Buffer.from('document'))
  })

  it('does not generate or write when Save As is canceled', async () => {
    vi.mocked(dialog.showSaveDialog).mockResolvedValue({ canceled: true, filePath: '' })
    await expect(service.export(board, window, createExportOptions(ExportMode.full, 'Story'))).resolves.toBe(false)
    expect(buildStoryDocument).not.toHaveBeenCalled()
    expect(writeFile).not.toHaveBeenCalled()
  })

  it('sanitizes the chosen document title for the suggested filename', async () => {
    await service.export(board, window, createExportOptions(ExportMode.full, 'My: Story? '))
    expect(dialog.showSaveDialog).toHaveBeenCalledWith(window, expect.objectContaining({ defaultPath: 'My_ Story_-2026-11-08_17-05-32.docx' }))
  })

  it('propagates write failures', async () => {
    vi.mocked(writeFile).mockRejectedValue(new Error('Access denied'))
    await expect(service.export(board, window, createExportOptions(ExportMode.full, 'Story'))).rejects.toThrow('Access denied')
  })

  it('does not write if generation fails', async () => {
    vi.mocked(Packer.toBuffer).mockRejectedValue(new Error('Generation failed'))
    await expect(service.export(board, window, createExportOptions(ExportMode.full, 'Story'))).rejects.toThrow('Generation failed')
    expect(writeFile).not.toHaveBeenCalled()
  })
})
