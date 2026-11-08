import { writeFile } from 'node:fs/promises'
import { dialog, type BrowserWindow } from 'electron'
import { Packer } from 'docx'
import type { StoryBoard } from '../../shared/story.schemas'
import { buildStoryDocument } from './story-document.mapper'
import { ExportMode, type StoryExportOptions } from '../../shared/story-export.models'
import { buildStoryExportFilename } from './story-export-filename.helper'

export class StoryExportService {
  public async export(board: StoryBoard, window: BrowserWindow, options: StoryExportOptions): Promise<boolean> {
    const titlesOnly = options.mode === ExportMode.titles
    const result = await dialog.showSaveDialog(window, {
      title: titlesOnly ? 'Export story titles' : 'Export story',
      defaultPath: buildStoryExportFilename(options, new Date()),
      filters: [{ name: 'Word document', extensions: ['docx'] }]
    })
    if (result.canceled || !result.filePath) {
      return false
    }
    const document = buildStoryDocument(board, options)
    const buffer = await Packer.toBuffer(document)
    await writeFile(result.filePath, buffer)
    return true
  }
}
