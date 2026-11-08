import type { StoryEvent } from '../../shared/story.schemas'

export interface ExportTextRun { text: string; italics: boolean }
export interface ExportTextParagraph { runs: ExportTextRun[]; sceneBreak: boolean }

export function mapEventRuns(event: StoryEvent, includeNotes: boolean): ExportTextRun[] {
  const start = event.text.length - event.text.trimStart().length
  const end = event.text.trimEnd().length
  const runs: ExportTextRun[] = []
  let cursor = start
  // Notes use original UTF-16 offsets, so insert them before newline normalization or trimming.
  for (const note of includeNotes ? [...(event.notes ?? [])].sort((left, right) => left.to - right.to) : []) {
    const position = Math.max(start, Math.min(note.to, end))
    runs.push({ text: event.text.slice(cursor, position), italics: false })
    runs.push({ text: ` [${note.text}]`, italics: true })
    cursor = position
  }
  runs.push({ text: event.text.slice(cursor, end), italics: false })
  return runs
}

export function mapProseParagraphs(runs: ExportTextRun[]): ExportTextParagraph[] {
  const lines: ExportTextRun[][] = [[]]
  for (const run of runs) {
    run.text.split(/\r\n|\r|\n/).forEach((text, index) => {
      if (index > 0) lines.push([])
      lines[lines.length - 1]?.push({ text, italics: run.italics })
    })
  }
  return lines.filter((line) => line.some((run) => run.text.trim())).map((line) => ({
    runs: line,
    sceneBreak: line.map((run) => run.text).join('').trim() === '* * *'
  }))
}
