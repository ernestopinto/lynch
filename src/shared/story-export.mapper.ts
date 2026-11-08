import { ExportDocumentType, ExportMode, ExportPurpose, type StoryExportOptions } from './story-export.models'
import { storyExportOptionsSchema, type storyExportOptionsDto } from './story-export.schemas'

export function createExportOptions(mode: ExportMode, title: string, purpose: ExportPurpose = ExportPurpose.publisher): StoryExportOptions {
  return {
    mode, purpose, title, author: '', documentType: ExportDocumentType.treatment,
    titlePage: purpose === ExportPurpose.publisher || purpose === ExportPurpose.treatment,
    anonymous: purpose === ExportPurpose.competition,
    numberPages: false, numberOutline: false, doubleSpacing: false,
    chapterBreaks: mode === ExportMode.full && purpose !== ExportPurpose.legacy && purpose !== ExportPurpose.treatment,
    sceneBreaks: false, includeEventTitles: false, includeNotes: false
  }
}

export function changeExportPurpose(options: StoryExportOptions, purpose: ExportPurpose): StoryExportOptions {
  return { ...createExportOptions(options.mode, options.title, purpose), author: options.author, numberPages: options.numberPages, numberOutline: options.numberOutline }
}

export function toExportOptionsDto(options: StoryExportOptions): storyExportOptionsDto {
  return storyExportOptionsSchema.parse({ ...options, author: options.anonymous ? '' : options.author })
}

export function parseExportOptions(payload: unknown): StoryExportOptions {
  const dto = storyExportOptionsSchema.parse(payload)
  return { ...dto, author: dto.anonymous ? '' : dto.author }
}

export function exportValidationMessage(options: StoryExportOptions): string | null {
  const result = storyExportOptionsSchema.safeParse(options)
  return result.success ? null : result.error.issues[0]?.message ?? 'Review the export options.'
}

export function exportFormatSummary(options: StoryExportOptions): string {
  const format = options.purpose === ExportPurpose.legacy
    ? 'Courier New 12 pt · current page layout and paragraph spacing'
    : `A4 portrait · Times New Roman 12 pt · 2.5 cm margins · ${options.doubleSpacing ? '2.0' : '1.5'} line spacing · left aligned · 1.25 cm first-line indent · no blank paragraphs`
  return `${format}. ${options.numberPages ? 'Content pages numbered from 1. The title page is never numbered.' : 'No page numbers.'}`
}
