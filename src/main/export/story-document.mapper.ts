import { Document, HeadingLevel, Paragraph, TextRun } from 'docx'
import { buildStoryPreview } from '../../shared/story-chain.logic'
import type { StoryBoard } from '../../shared/story.schemas'

export function buildStoryDocument(board: StoryBoard): Document {
  return new Document({
    title: board.project.name,
    creator: 'Lynch',
    styles: { default: { document: { run: { font: 'Calibri', size: 24 } } } },
    sections: [{
      children: buildStoryPreview(board).flatMap((section) => [
        new Paragraph({
          text: section.chain.name,
          heading: HeadingLevel.HEADING_1,
          keepNext: true,
          spacing: { before: 240, after: 160 }
        }),
        ...section.paragraphs.map((text) => new Paragraph({
          children: text.split(/\r\n|\r|\n/).map((line, index) =>
            new TextRun({ text: line, ...(index > 0 ? { break: 1 } : {}) })
          ),
          spacing: { after: 160 }
        }))
      ])
    }]
  })
}
