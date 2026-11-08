export const ExportMode = { full: 'full', titles: 'titles' } as const
export type ExportMode = (typeof ExportMode)[keyof typeof ExportMode]

export const ExportPurpose = {
  publisher: 'publisher', competition: 'competition', editing: 'editing',
  treatment: 'treatment', legacy: 'legacy'
} as const
export type ExportPurpose = (typeof ExportPurpose)[keyof typeof ExportPurpose]

export const ExportDocumentType = {
  treatment: 'Treatment', synopsis: 'Synopsis', profiles: 'Character profiles'
} as const
export type ExportDocumentType = (typeof ExportDocumentType)[keyof typeof ExportDocumentType]

export interface StoryExportOptions {
  mode: ExportMode
  purpose: ExportPurpose
  title: string
  author: string
  documentType: ExportDocumentType
  titlePage: boolean
  anonymous: boolean
  numberPages: boolean
  numberOutline: boolean
  doubleSpacing: boolean
  chapterBreaks: boolean
  sceneBreaks: boolean
  includeEventTitles: boolean
  includeNotes: boolean
}

export interface ExportPurposeChoice {
  value: ExportPurpose
  label: string
  guidance: string
}

export const exportPurposeChoices: readonly ExportPurposeChoice[] = [
  { value: ExportPurpose.publisher, label: 'Publisher — novel / short story', guidance: 'Standard prose. Check whether the publisher requests DOCX or PDF, a full manuscript or sample, synopsis, and author bio.' },
  { value: ExportPurpose.competition, label: 'Literary competition', guidance: 'Standard prose fallback. The competition rules take precedence: check margins, length, pagination, pen names, filenames, and metadata.' },
  { value: ExportPurpose.editing, label: 'Editing / proofreading', guidance: 'Editable standard prose. Choose double spacing if your editor requests extra room. Track Changes is not automatically enabled.' },
  { value: ExportPurpose.treatment, label: 'Producer — treatment / synopsis / profiles', guidance: 'Formats your existing text; it does not write a synopsis or character profiles. Check whether “argumento” means treatment or screenplay.' },
  { value: ExportPurpose.legacy, label: 'Current Lynch formatting', guidance: 'Courier New 12 pt with the existing chain headings and paragraph spacing. This is not a submission standard.' }
]
