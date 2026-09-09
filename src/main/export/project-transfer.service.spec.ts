import { beforeEach, describe, expect, it, vi } from 'vitest'
import { dialog, type BrowserWindow } from 'electron'
import { readFile, writeFile } from 'node:fs/promises'
import { ProjectTransferService } from './project-transfer.service'
import { StoryBoardRepository } from '../database/story-board.repository'
import { parseProjectFile, serializeProjectFile } from '../../shared/project-file.mapper'
import type { StoryBoard } from '../../shared/story.schemas'

vi.mock('electron', () => ({ dialog: { showOpenDialog: vi.fn(), showSaveDialog: vi.fn(), showMessageBox: vi.fn() } }))
vi.mock('node:fs/promises', () => {
  const methods = { readFile: vi.fn(), writeFile: vi.fn() }
  return { ...methods, default: methods }
})
vi.mock('../database/story-board.repository', () => ({ StoryBoardRepository: vi.fn() }))

const board: StoryBoard = {
  project: { id: 'portable', name: 'História', createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z' },
  chains: [], events: [], connectors: []
}
const repository = Object.create(StoryBoardRepository.prototype) as StoryBoardRepository
repository.listProjects = vi.fn(() => [board.project])
repository.importProjectBoard = vi.fn(() => board.project)
const service = new ProjectTransferService(repository)
const window = {} as BrowserWindow

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(readFile).mockResolvedValue(serializeProjectFile(board))
  vi.mocked(dialog.showOpenDialog).mockResolvedValue({ canceled: false, filePaths: ['shared.lynch'] })
  vi.mocked(repository.listProjects).mockReturnValue([board.project])
})

describe('portable projects', () => {
  it('exports Unicode project data in a versioned portable file', async () => {
    vi.mocked(dialog.showSaveDialog).mockResolvedValue({ canceled: false, filePath: 'shared.lynch' })
    await expect(service.export(board, window)).resolves.toBe(true)
    expect(writeFile).toHaveBeenCalledWith('shared.lynch', serializeProjectFile(board), 'utf8')
    expect(parseProjectFile(serializeProjectFile(board))).toEqual(board)
  })

  it('does not write after export cancellation', async () => {
    vi.mocked(dialog.showSaveDialog).mockResolvedValue({ canceled: true, filePath: '' })
    await expect(service.export(board, window)).resolves.toBe(false)
    expect(writeFile).not.toHaveBeenCalled()
  })

  it('requires an explicit Yes to overwrite a matching project', async () => {
    vi.mocked(dialog.showMessageBox).mockResolvedValue({ response: 0, checkboxChecked: false })
    await expect(service.import(window)).resolves.toBeNull()
    expect(repository.importProjectBoard).not.toHaveBeenCalled()
    expect(dialog.showMessageBox).toHaveBeenCalledWith(window, expect.objectContaining({ defaultId: 0, cancelId: 0 }))
    vi.mocked(dialog.showMessageBox).mockResolvedValue({ response: 1, checkboxChecked: false })
    await expect(service.import(window)).resolves.toEqual(board.project)
    expect(repository.importProjectBoard).toHaveBeenCalledWith(board, true)
  })

  it('imports new project identities without an overwrite prompt', async () => {
    vi.mocked(repository.listProjects).mockReturnValue([])
    await service.import(window)
    expect(dialog.showMessageBox).not.toHaveBeenCalled()
    expect(repository.importProjectBoard).toHaveBeenCalledWith(board, false)
  })

  it('leaves storage untouched on file-picker cancellation', async () => {
    vi.mocked(dialog.showOpenDialog).mockResolvedValue({ canceled: true, filePaths: [] })
    await expect(service.import(window)).resolves.toBeNull()
    expect(readFile).not.toHaveBeenCalled()
    expect(repository.importProjectBoard).not.toHaveBeenCalled()
  })

  it.each(['not json', '{"format":"lynch-project","version":99}', '{"format":"lynch-project","version":1,"board":{}}'])(
    'rejects malformed or unsupported input before storage: %s', async (contents) => {
      vi.mocked(readFile).mockResolvedValue(contents)
      await expect(service.import(window)).rejects.toThrow('Invalid or unsupported Lynch project file')
      expect(repository.importProjectBoard).not.toHaveBeenCalled()
    }
  )
})
