import { z } from 'zod'
import { ExportDocumentType, ExportMode, ExportPurpose } from './story-export.models'

export const storyExportOptionsSchema = z.object({
  mode: z.enum(ExportMode),
  purpose: z.enum(ExportPurpose),
  title: z.string().trim().min(1, 'Enter a document title.').max(200),
  author: z.string().trim().max(120),
  documentType: z.enum(ExportDocumentType),
  titlePage: z.boolean(),
  anonymous: z.boolean(),
  numberPages: z.boolean(),
  numberOutline: z.boolean(),
  doubleSpacing: z.boolean(),
  chapterBreaks: z.boolean(),
  sceneBreaks: z.boolean(),
  includeEventTitles: z.boolean(),
  includeNotes: z.boolean()
}).strict().superRefine((options, context) => {
  if (options.mode === ExportMode.titles && (options.includeNotes || options.includeEventTitles || options.sceneBreaks)) {
    context.addIssue({ code: 'custom', message: 'Titles-only exports cannot include descriptions, notes, or scene breaks.' })
  }
  if (options.doubleSpacing && options.purpose !== ExportPurpose.editing) {
    context.addIssue({ code: 'custom', message: 'Double spacing is available for editing exports.' })
  }
  if (options.purpose === ExportPurpose.legacy && options.titlePage) {
    context.addIssue({ code: 'custom', message: 'Current Lynch formatting does not include a title page.' })
  }
  if (options.titlePage && options.purpose === ExportPurpose.publisher && !options.anonymous && !options.author) {
    context.addIssue({ code: 'custom', path: ['author'], message: 'Enter an author or pen name, or select anonymous export.' })
  }
})

export type storyExportOptionsDto = z.infer<typeof storyExportOptionsSchema>
