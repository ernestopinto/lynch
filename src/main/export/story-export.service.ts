import { writeFile } from 'node:fs/promises'
import { dialog, type BrowserWindow } from 'electron'
import { Packer } from 'docx'
import type { StoryBoard } from '../../shared/story.schemas'
import { buildStoryDocument } from './story-document.mapper'

export class StoryExportService {
  public async export(board: StoryBoard, window: BrowserWindow): Promise<boolean> {
    const name = board.project.name.replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_').replace(/[. ]+$/, '')
    const result = await dialog.showSaveDialog(window, {
      title: 'Export story',
      defaultPath: `${name || 'Story'}.docx`,
      filters: [{ name: 'Word document', extensions: ['docx'] }]
    })
    if (result.canceled || !result.filePath) {
      return false
    }
    const buffer = await Packer.toBuffer(buildStoryDocument(board))
    await writeFile(result.filePath, buffer)
    return true
  }
}
