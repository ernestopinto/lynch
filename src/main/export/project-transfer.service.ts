import { readFile, writeFile } from 'node:fs/promises'
import { dialog, type BrowserWindow } from 'electron'
import { parseProjectFile, serializeProjectFile } from '../../shared/project-file.mapper'
import type { StoryBoard, StoryProject } from '../../shared/story.schemas'
import type { StoryBoardRepository } from '../database/story-board.repository'

export class ProjectTransferService {
  public constructor(private readonly repository: StoryBoardRepository) {}

  public async export(board: StoryBoard, window: BrowserWindow): Promise<boolean> {
    const contents = serializeProjectFile(board)
    const name = board.project.name.replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_').replace(/[. ]+$/, '')
    const result = await dialog.showSaveDialog(window, {
      title: 'Export project',
      defaultPath: `${name || 'Project'}.lynch`,
      filters: [{ name: 'Lynch project', extensions: ['lynch'] }]
    })
    if (result.canceled || !result.filePath) return false
    await writeFile(result.filePath, contents, 'utf8')
    return true
  }

  public async import(window: BrowserWindow): Promise<StoryProject | null> {
    const result = await dialog.showOpenDialog(window, {
      title: 'Import project',
      properties: ['openFile'],
      filters: [{ name: 'Lynch project', extensions: ['lynch'] }]
    })
    const path = result.filePaths[0]
    if (result.canceled || !path) return null
    const board = parseProjectFile(await readFile(path, 'utf8'))
    const existing = this.repository.listProjects().find((project) => project.id === board.project.id)
    if (existing) {
      const confirmation = await dialog.showMessageBox(window, {
        type: 'warning',
        title: 'Overwrite project?',
        message: `Overwrite “${existing.name}”?`,
        detail: 'This project already exists in this Lynch installation. Importing will replace all its contents with the shared file. This cannot be undone. Continue?',
        buttons: ['No', 'Yes, overwrite'],
        defaultId: 0,
        cancelId: 0,
        noLink: true
      })
      if (confirmation.response !== 1) return null
    }
    return this.repository.importProjectBoard(board, Boolean(existing))
  }
}
