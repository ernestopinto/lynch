import {
  AlignmentType, Document, Footer, HeadingLevel, LineRuleType, PageNumber,
  Paragraph, SectionType, TextRun, type IParagraphOptions, type IStylesOptions
} from 'docx'
import { orderStoryChains } from '../../shared/story-chain.logic'
import type { StoryBoard, StoryEvent } from '../../shared/story.schemas'
import { ExportMode, ExportPurpose, type StoryExportOptions } from '../../shared/story-export.models'
import { mapEventRuns, mapProseParagraphs, type ExportTextRun } from './story-export-content.mapper'
import { resolveExportProfile, type StoryExportProfile } from './story-export-profile.mapper'

export function buildStoryDocument(board: StoryBoard, options: StoryExportOptions): Document {
  const profile = resolveExportProfile(options)
  const pageLayout = !profile.legacy ? {
    size: { width: 11906, height: 16838 },
    margin: { top: profile.margin, bottom: profile.margin, left: profile.margin, right: profile.margin }
  } : {}
  return new Document({
    title: options.title,
    creator: options.anonymous ? '' : options.author,
    lastModifiedBy: options.anonymous ? '' : options.author,
    styles: buildStyles(profile),
    sections: [
      ...(options.titlePage ? [{
        properties: { page: pageLayout },
        children: buildTitlePage(options, profile)
      }] : []),
      {
      properties: {
        ...(options.titlePage ? { type: SectionType.NEXT_PAGE } : {}),
        page: {
          ...pageLayout,
          ...(options.numberPages ? { pageNumbers: { start: 1 } } : {})
        }
      },
      ...(options.numberPages ? { footers: { default: buildFooter(profile) } } : {}),
      children: [
        ...orderStoryChains(board).flatMap((section, index) => [
          new Paragraph({
            text: options.numberOutline ? `${index + 1} - ${section.chain.name}` : section.chain.name,
            heading: HeadingLevel.HEADING_1, keepNext: true,
            pageBreakBefore: index > 0 && options.chapterBreaks,
            spacing: profile.legacy ? { before: 240, after: 160 } : {
              before: index > 0 && !options.chapterBreaks ? 240 : 0, after: 240
            }
          }),
          ...buildChainParagraphs(section.events, options, profile, index + 1)
        ])
      ]
    }]
  })
}

function buildStyles(profile: StoryExportProfile): IStylesOptions {
  const run = { font: profile.font, size: profile.fontSize, color: '000000' }
  if (profile.legacy) return { default: {
    document: { run: { font: profile.font, size: profile.fontSize } },
    heading1: { run: { ...run, size: profile.chainHeadingSize, bold: true } },
    heading2: { run: { ...run, bold: true } }
  } }
  const paragraph = {
    alignment: AlignmentType.LEFT,
    spacing: { before: 0, after: 0, line: profile.lineSpacing, lineRule: LineRuleType.AUTO },
    indent: { firstLine: profile.firstLineIndent }
  }
  const heading = { run: { ...run, bold: true }, paragraph: { ...paragraph, indent: { firstLine: 0 }, keepNext: true } }
  return { default: { document: { run, paragraph },
    heading1: { ...heading, run: { ...heading.run, size: profile.chainHeadingSize } }, heading2: heading, title: {
    run: { ...run, size: 32 }, paragraph: { ...paragraph, alignment: AlignmentType.CENTER, indent: { firstLine: 0 } }
  } } }
}

function buildFooter(profile: StoryExportProfile): Footer {
  return new Footer({ children: [new Paragraph({
    alignment: AlignmentType.CENTER, indent: { firstLine: 0 }, spacing: { before: 0, after: 0, line: 240 },
    children: [new TextRun({ children: [PageNumber.CURRENT], font: profile.font, size: profile.fontSize, color: '000000' })]
  })] })
}

function buildTitlePage(options: StoryExportOptions, profile: StoryExportProfile): Paragraph[] {
  if (!options.titlePage) return []
  const titleLines = [options.title]
  if (!options.anonymous && options.author) titleLines.push(options.author)
  if (options.purpose === ExportPurpose.treatment) titleLines.push(options.documentType)
  return titleLines.map((text, index) => new Paragraph({
    ...(index === 0 ? { heading: HeadingLevel.TITLE } : {}),
    alignment: AlignmentType.CENTER, indent: { firstLine: 0 },
    spacing: { before: index === 0 ? 1440 : 240, after: 0, line: profile.lineSpacing },
    children: [new TextRun({ text, font: profile.font, size: index === 0 ? 32 : 24, color: '000000' })]
  }))
}

function buildChainParagraphs(events: StoryEvent[], options: StoryExportOptions, profile: StoryExportProfile, chainNumber: number): Paragraph[] {
  if (options.mode === ExportMode.titles) return events.map((event, index) =>
    bodyParagraph([{ text: options.numberOutline ? `${chainNumber}.${index + 1} - ${event.title}` : event.title, italics: false }], profile, index > 0 ? 240 : 0))
  const paragraphs: Paragraph[] = []
  let previousEndsInBreak = false
  let emittedEvents = 0
  for (const event of events) {
    const content = mapProseParagraphs(mapEventRuns(event, options.includeNotes))
    if (!event.text.trim() && !options.includeEventTitles) continue
    const startsInBreak = content[0]?.sceneBreak ?? false
    if (options.sceneBreaks && emittedEvents > 0 && !previousEndsInBreak && !startsInBreak) {
      paragraphs.push(sceneBreakParagraph(profile))
    }
    if (options.includeEventTitles) {
      paragraphs.push(new Paragraph({
        text: event.title, heading: HeadingLevel.HEADING_2, keepNext: true, indent: { firstLine: 0 },
        spacing: { before: emittedEvents > 0 ? 240 : 0 }
      }))
    }
    if (profile.legacy) {
      if (event.text.trim()) paragraphs.push(bodyParagraph(mapEventRuns(event, options.includeNotes), profile))
    } else {
      let lastWasBreak = !options.includeEventTitles && previousEndsInBreak
      for (const line of content) {
        if (!line.sceneBreak || !lastWasBreak) {
          paragraphs.push(line.sceneBreak ? sceneBreakParagraph(profile) : bodyParagraph(line.runs, profile))
        }
        lastWasBreak = line.sceneBreak
      }
    }
    previousEndsInBreak = content[content.length - 1]?.sceneBreak ?? false
    emittedEvents += 1
  }
  return paragraphs
}

function sceneBreakParagraph(profile: StoryExportProfile): Paragraph {
  return new Paragraph({ ...bodyProperties(profile), alignment: AlignmentType.CENTER, indent: { firstLine: 0 }, text: '* * *' })
}

function bodyProperties(profile: StoryExportProfile): IParagraphOptions {
  return profile.legacy ? { spacing: { after: 160 } } : {
    alignment: AlignmentType.LEFT, indent: { firstLine: profile.firstLineIndent },
    spacing: { before: 0, after: 0, line: profile.lineSpacing, lineRule: LineRuleType.AUTO }, widowControl: true
  }
}

function bodyParagraph(runs: ExportTextRun[], profile: StoryExportProfile, spaceBefore = 0): Paragraph {
  const properties = bodyProperties(profile)
  return new Paragraph({ ...properties, spacing: { ...properties.spacing, before: spaceBefore }, children: runs.flatMap((run) =>
    run.text.split(/\r\n|\r|\n/).map((text, index) => new TextRun({ text, italics: run.italics, ...(index > 0 ? { break: 1 } : {}) }))
  ) })
}
