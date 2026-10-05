import { Document, HeadingLevel, Paragraph, TextRun } from 'docx'
import { orderStoryChains } from '../../shared/story-chain.logic'
import type { StoryBoard, StoryEvent } from '../../shared/story.schemas'

export function buildStoryDocument(board: StoryBoard, includeNotes = false, titlesOnly = false): Document {
  return new Document({
    title: board.project.name,
    creator: 'Lynch',
    styles: { default: { document: { run: { font: 'Courier New', size: 24 } } } },
    sections: [{
      children: orderStoryChains(board).flatMap((section) => [
        new Paragraph({
          text: section.chain.name,
          heading: HeadingLevel.HEADING_1,
          keepNext: true,
          spacing: { before: 240, after: 160 }
        }),
        ...section.events.filter((event) => titlesOnly || event.text.trim().length > 0).map((event) => new Paragraph({
          children: titlesOnly ? buildTextRuns(event.title) : buildEventRuns(event, includeNotes),
          spacing: { after: 160 }
        }))
      ])
    }]
  })
}

function buildEventRuns(event: StoryEvent, includeNotes: boolean): TextRun[] {
  if (!includeNotes || !event.notes?.length) {
    return buildTextRuns(event.text.trim())
  }

  const runs: TextRun[] = []
  const start = event.text.length - event.text.trimStart().length
  const end = event.text.trimEnd().length
  let cursor = start

  for (const note of [...event.notes].sort((left, right) => left.to - right.to)) {
    const position = Math.max(start, Math.min(note.to, end))
    runs.push(...buildTextRuns(event.text.slice(cursor, position)))
    runs.push(...buildTextRuns(` [${note.text}]`, true))
    cursor = position
  }
  runs.push(...buildTextRuns(event.text.slice(cursor, end)))
  return runs
}

function buildTextRuns(text: string, italics = false): TextRun[] {
  return text.split(/\r\n|\r|\n/).map((line, index) =>
    new TextRun({ text: line, italics, ...(index > 0 ? { break: 1 } : {}) })
  )
}
