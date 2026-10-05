import { writeFile } from 'node:fs/promises'
import { dialog, type BrowserWindow } from 'electron'
import { Packer } from 'docx'
import type { StoryBoard } from '../../shared/story.schemas'
import { buildStoryDocument } from './story-document.mapper'

export class StoryExportService {
  public async export(board: StoryBoard, window: BrowserWindow, titlesOnly = false): Promise<boolean> {
    const confirmation = titlesOnly ? { response: 0, checkboxChecked: false } : await dialog.showMessageBox(window, {
      type: 'question',
      title: 'Export story',
      message: 'Export this story to DOCX?',
      buttons: ['OK', 'Cancel'],
      defaultId: 0,
      cancelId: 1,
      checkboxLabel: 'Include Notes',
      checkboxChecked: false
    })
    if (confirmation.response !== 0) {
      return false
    }
    const name = board.project.name.replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_').replace(/[. ]+$/, '')
    const result = await dialog.showSaveDialog(window, {
      title: titlesOnly ? 'Export story titles' : 'Export story',
      defaultPath: `${name || 'Story'}${titlesOnly ? '-titles' : ''}.docx`,
      filters: [{ name: 'Word document', extensions: ['docx'] }]
    })
    if (result.canceled || !result.filePath) {
      return false
    }
    const document = titlesOnly
      ? buildStoryDocument(board, false, true)
      : buildStoryDocument(board, confirmation.checkboxChecked)
    const buffer = await Packer.toBuffer(document)
    await writeFile(result.filePath, buffer)
    return true
  }
}
