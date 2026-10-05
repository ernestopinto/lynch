// @vitest-environment node
import { writeFile } from 'node:fs/promises'
import { dialog, type BrowserWindow } from 'electron'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { StoryBoard } from '../../shared/story.schemas'
import { buildStoryDocument } from './story-document.mapper'
import { StoryExportService } from './story-export.service'

vi.mock('electron', () => ({ dialog: { showMessageBox: vi.fn(), showSaveDialog: vi.fn() } }))
vi.mock('node:fs/promises', () => ({ writeFile: vi.fn() }))
vi.mock('./story-document.mapper', () => ({ buildStoryDocument: vi.fn() }))
vi.mock('docx', () => ({ Packer: { toBuffer: vi.fn().mockResolvedValue(Buffer.from('document')) } }))

const board: StoryBoard = {
  project: { id: 'project', name: 'Story', createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z' },
  chains: [], events: [], connectors: []
}
const window = {} as BrowserWindow
const service = new StoryExportService()

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(dialog.showMessageBox).mockResolvedValue({ response: 0, checkboxChecked: false })
  vi.mocked(dialog.showSaveDialog).mockResolvedValue({ canceled: false, filePath: 'Story.docx' })
})

describe('story export confirmation', () => {
  it('exports titles with a distinct DOCX filename and no notes prompt', async () => {
    await expect(service.export(board, window, true)).resolves.toBe(true)
    expect(dialog.showMessageBox).not.toHaveBeenCalled()
    expect(dialog.showSaveDialog).toHaveBeenCalledWith(window, expect.objectContaining({
      defaultPath: 'Story-titles.docx', filters: [{ name: 'Word document', extensions: ['docx'] }]
    }))
    expect(buildStoryDocument).toHaveBeenCalledWith(board, false, true)
    expect(writeFile).toHaveBeenCalledWith('Story.docx', Buffer.from('document'))
  })

  it('does not write a titles document when saving is canceled', async () => {
    vi.mocked(dialog.showSaveDialog).mockResolvedValue({ canceled: true, filePath: '' })
    await expect(service.export(board, window, true)).resolves.toBe(false)
    expect(buildStoryDocument).not.toHaveBeenCalled()
    expect(writeFile).not.toHaveBeenCalled()
  })

  it('stops before the save dialog when confirmation is canceled', async () => {
    vi.mocked(dialog.showMessageBox).mockResolvedValue({ response: 1, checkboxChecked: true })
    await expect(service.export(board, window)).resolves.toBe(false)
    expect(dialog.showMessageBox).toHaveBeenCalledWith(window, expect.objectContaining({
      buttons: ['OK', 'Cancel'], cancelId: 1, checkboxLabel: 'Include Notes', checkboxChecked: false
    }))
    expect(dialog.showSaveDialog).not.toHaveBeenCalled()
    expect(buildStoryDocument).not.toHaveBeenCalled()
    expect(writeFile).not.toHaveBeenCalled()
  })

  it.each([false, true])('exports with Include Notes set to %s', async (includeNotes) => {
    vi.mocked(dialog.showMessageBox).mockResolvedValue({ response: 0, checkboxChecked: includeNotes })
    await expect(service.export(board, window)).resolves.toBe(true)
    expect(buildStoryDocument).toHaveBeenCalledWith(board, includeNotes)
    expect(writeFile).toHaveBeenCalledWith('Story.docx', Buffer.from('document'))
  })

  it('does not generate or write a document when the save dialog is canceled', async () => {
    vi.mocked(dialog.showSaveDialog).mockResolvedValue({ canceled: true, filePath: '' })
    await expect(service.export(board, window)).resolves.toBe(false)
    expect(buildStoryDocument).not.toHaveBeenCalled()
    expect(writeFile).not.toHaveBeenCalled()
  })
})
