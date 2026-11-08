// @vitest-environment node
import { Packer } from 'docx'
import { describe, expect, it } from 'vitest'
import { createExportOptions } from '../../shared/story-export.mapper'
import { ExportMode, ExportPurpose, ExportDocumentType } from '../../shared/story-export.models'
import { buildStoryDocument } from './story-document.mapper'
import { createExportTestBoard } from '../../shared/testing/story-export.fixture'
import { readDocxXml, xmlPart } from './testing/docx-xml.helper'
import { mapEventRuns, mapProseParagraphs } from './story-export-content.mapper'

describe('purpose-based DOCX formatting', () => {
  it.each(Object.values(ExportPurpose))('makes chain headings larger than event titles and body for %s', async (purpose) => {
    for (const mode of Object.values(ExportMode)) {
      const options = { ...createExportOptions(mode, 'Story', purpose), author: 'Author', numberOutline: true, includeEventTitles: mode === ExportMode.full }
      const parts = readDocxXml(await Packer.toBuffer(buildStoryDocument(createExportTestBoard(), options)))
      const styles = xmlPart(parts, 'word/styles.xml')
      const heading1 = styles.match(/<w:style\b[^>]*w:styleId="Heading1"[^>]*>[\s\S]*?<\/w:style>/)?.[0]
      const heading2 = styles.match(/<w:style\b[^>]*w:styleId="Heading2"[^>]*>[\s\S]*?<\/w:style>/)?.[0]
      const defaults = styles.match(/<w:docDefaults>[\s\S]*?<\/w:docDefaults>/)?.[0]
      expect(heading1).toContain('<w:sz w:val="28"/>')
      expect(heading1).toContain('<w:b/>')
      expect(heading2).toContain('<w:sz w:val="24"/>')
      expect(defaults).toContain('<w:sz w:val="24"/>')
      expect(heading1).toContain(purpose === ExportPurpose.legacy ? 'Courier New' : 'Times New Roman')
      const paragraphs = xmlPart(parts, 'word/document.xml').match(/<w:p[ >][\s\S]*?<\/w:p>/g) ?? []
      expect(paragraphs.find((paragraph) => paragraph.includes('1 - Primeiro capítulo'))).toContain('w:val="Heading1"')
      const event = paragraphs.find((paragraph) => paragraph.includes('The arrival'))
      if (mode === ExportMode.full) expect(event).toContain('w:val="Heading2"')
      else expect(event).not.toContain('w:val="Heading1"')
    }
  })

  it.each(Object.values(ExportPurpose))('numbers the outline independently of page numbers for %s', async (purpose) => {
    const board = createExportTestBoard()
    const original = JSON.stringify(board)
    for (const mode of Object.values(ExportMode)) {
      for (const numberOutline of [false, true]) {
        const options = {
          ...createExportOptions(mode, 'Cover title', purpose), author: 'Author', numberOutline,
          includeEventTitles: mode === ExportMode.full
        }
        const parts = readDocxXml(await Packer.toBuffer(buildStoryDocument(board, options)))
        const xml = xmlPart(parts, 'word/document.xml')
        expect(xml).toContain(`>${numberOutline ? '1 - ' : ''}Primeiro capítulo</w:t>`)
        expect(xml).toContain(`>${numberOutline ? '2 - ' : ''}Segundo capítulo</w:t>`)
        const prefixTitles = numberOutline && mode === ExportMode.titles
        expect(xml).toContain(`>${prefixTitles ? '1.1 - ' : ''}The arrival</w:t>`)
        expect(xml).toContain(`>${prefixTitles ? '1.2 - ' : ''}The clue</w:t>`)
        expect(xml).toContain(`>${prefixTitles ? '2.1 - ' : ''}Empty description</w:t>`)
        expect(xml.indexOf('The arrival')).toBeLessThan(xml.indexOf('The clue'))
        expect(xml).not.toContain('footerReference')
        if (options.titlePage) expect(xml).toContain('>Cover title</w:t>')
        if (mode === ExportMode.full) expect(xml).toContain('>Second paragraph.</w:t>')
      }
    }
    expect(JSON.stringify(board)).toBe(original)
  })

  it.each(Object.values(ExportPurpose))('never numbers the title section and starts body numbering at 1 for %s', async (purpose) => {
    for (const mode of Object.values(ExportMode)) {
      for (const titlePage of purpose === ExportPurpose.legacy ? [false] : [false, true]) {
        for (const numberPages of [false, true]) {
          const options = { ...createExportOptions(mode, 'Story', purpose), author: 'Author', titlePage, numberPages, chapterBreaks: false }
          const parts = readDocxXml(await Packer.toBuffer(buildStoryDocument(createExportTestBoard(), options)))
          const xml = xmlPart(parts, 'word/document.xml')
          const sections = xml.match(/<w:sectPr>[\s\S]*?<\/w:sectPr>/g) ?? []
          expect(sections).toHaveLength(titlePage ? 2 : 1)
          if (titlePage) {
            expect(sections[0]).not.toContain('footerReference')
            expect(sections[0]).not.toContain('w:start=')
            expect(sections[1]).toContain('w:val="nextPage"')
          }
          const bodySection = sections[sections.length - 1]
          expect(bodySection?.includes('footerReference')).toBe(numberPages)
          expect(bodySection?.includes('<w:pgNumType w:start="1"')).toBe(numberPages)
          expect(xml).not.toContain('<w:pageBreakBefore/>')
          expect([...parts.keys()].filter((name) => /^word\/footer\d+\.xml$/.test(name))).toHaveLength(numberPages ? 1 : 0)
        }
      }
    }
  })

  it.each(Object.values(ExportPurpose))('separates continuous chain headings for %s without adding chapter-start gaps', async (purpose) => {
    for (const mode of Object.values(ExportMode)) {
      for (const chapterBreaks of [false, true]) {
        const options = { ...createExportOptions(mode, 'Story', purpose), author: 'Author', chapterBreaks }
        const parts = readDocxXml(await Packer.toBuffer(buildStoryDocument(createExportTestBoard(), options)))
        const paragraphs = xmlPart(parts, 'word/document.xml').match(/<w:p[ >][\s\S]*?<\/w:p>/g) ?? []
        const first = paragraphs.find((paragraph) => paragraph.includes('Primeiro capítulo'))
        const next = paragraphs.find((paragraph) => paragraph.includes('Segundo capítulo'))
        expect(first).toContain(`w:before="${purpose === ExportPurpose.legacy ? 240 : 0}"`)
        expect(next).toContain(`w:before="${purpose === ExportPurpose.legacy || !chapterBreaks ? 240 : 0}"`)
        expect(next).toContain('<w:keepNext/>')
        expect(next?.includes('<w:pageBreakBefore/>')).toBe(chapterBreaks)
      }
    }
  })

  it.each(Object.values(ExportPurpose))('separates event titles in both export layouts for %s', async (purpose) => {
    for (const mode of Object.values(ExportMode)) {
      const options = {
        ...createExportOptions(mode, 'Story', purpose),
        author: 'Author', includeEventTitles: mode === ExportMode.full
      }
      const parts = readDocxXml(await Packer.toBuffer(buildStoryDocument(createExportTestBoard(), options)))
      const paragraphs = xmlPart(parts, 'word/document.xml').match(/<w:p[ >][\s\S]*?<\/w:p>/g) ?? []
      const first = paragraphs.find((paragraph) => paragraph.includes('The arrival'))
      const second = paragraphs.find((paragraph) => paragraph.includes('The clue'))
      expect(first).toContain('w:before="0"')
      expect(second).toContain('w:before="240"')
      if (mode === ExportMode.full) expect(second).toContain('<w:keepNext/>')
    }
  })

  for (const purpose of Object.values(ExportPurpose)) {
    for (const mode of Object.values(ExportMode)) {
      it.each([false, true])(`${purpose} / ${mode}: optional numbering %s`, async (numberPages) => {
        const board = createExportTestBoard()
        const options = { ...createExportOptions(mode, board.project.name, purpose), author: 'Pen Name', numberPages }
        const parts = readDocxXml(await Packer.toBuffer(buildStoryDocument(board, options)))
        const document = xmlPart(parts, 'word/document.xml')
        const styles = xmlPart(parts, 'word/styles.xml')
        const footers = [...parts].filter(([name]) => /^word\/footer\d+\.xml$/.test(name))
        expect(footers.length).toBe(numberPages ? 1 : 0)
        expect(document.includes('<w:pgNumType w:start="1"')).toBe(numberPages)
        expect(document).not.toContain('<w:titlePg')
        expect(document.match(/<w:sectPr>/g)).toHaveLength(options.titlePage ? 2 : 1)
        if (numberPages) expect(footers[0]?.[1]).toContain('PAGE')
        if (purpose !== ExportPurpose.legacy) {
          expect(document).toContain('w:w="11906" w:h="16838"')
          expect(document).toContain('w:top="1417"')
          expect(document).toContain('w:left="1417"')
          expect(document).toContain('w:bottom="1417"')
          expect(document).toContain('w:right="1417"')
          expect(styles).toContain('Times New Roman')
          expect(styles).toContain('w:line="360"')
          expect(styles).toContain('w:firstLine="709"')
          expect(styles).toContain('w:sz w:val="24"')
        } else expect(styles).toContain('Courier New')
        if (mode === ExportMode.titles) {
          expect(document).toContain('The arrival')
          expect(document).toContain('Empty description')
          expect(document).not.toContain('João')
          expect(document.indexOf('The arrival')).toBeLessThan(document.indexOf('The clue'))
        } else {
          expect(document).toContain('João')
          expect(document).not.toContain('The arrival')
        }
      })
    }
  }

  it('exports identity only when allowed and labels treatment title pages', async () => {
    const board = createExportTestBoard()
    for (const anonymous of [true, false]) {
      const options = { ...createExportOptions(ExportMode.full, 'Export title', ExportPurpose.treatment), author: 'Secret Author', anonymous, documentType: ExportDocumentType.synopsis }
      const parts = readDocxXml(await Packer.toBuffer(buildStoryDocument(board, options)))
      expect(xmlPart(parts, 'word/document.xml')).toContain('Synopsis')
      expect(xmlPart(parts, 'word/document.xml')).toContain('Export title')
      expect([...parts.values()].join('').includes('Secret Author')).toBe(!anonymous)
    }
  })

  it('uses double spacing, paragraph breaks and separate title/notes options without mutating the board', async () => {
    const board = createExportTestBoard()
    const before = JSON.stringify(board)
    const options = { ...createExportOptions(ExportMode.full, 'Story', ExportPurpose.editing), doubleSpacing: true, includeNotes: true, includeEventTitles: true, sceneBreaks: true }
    const parts = readDocxXml(await Packer.toBuffer(buildStoryDocument(board, options)))
    const xml = xmlPart(parts, 'word/document.xml')
    expect(xmlPart(parts, 'word/styles.xml')).toContain('w:line="480"')
    expect(xml).toContain('The arrival')
    expect(xml).toContain('Empty description')
    expect(xml).toContain('Inspector &amp; friend')
    expect(xml).toContain('<w:i/>')
    expect(xml).not.toContain('<w:br/>')
    expect(xml.match(/\* \* \*/g)).toHaveLength(1)
    expect(xml).toContain('<w:pageBreakBefore/>')
    expect(JSON.stringify(board)).toBe(before)
  })

  it('does not double an existing boundary scene marker', async () => {
    const board = createExportTestBoard()
    const first = board.events.find((event) => event.id === 'first')
    const second = board.events.find((event) => event.id === 'second')
    if (!first || !second) throw new Error('Missing fixture')
    first.text = 'First\n* * *'
    first.notes = []
    second.text = '* * *\nSecond'
    const parts = readDocxXml(await Packer.toBuffer(buildStoryDocument(board, {
      ...createExportOptions(ExportMode.full, 'Story', ExportPurpose.editing), sceneBreaks: true
    })))
    expect(xmlPart(parts, 'word/document.xml').match(/\* \* \*/g)).toHaveLength(1)
  })

  it('maps note endpoints using original UTF-16 offsets across newlines and emoji', () => {
    const event = createExportTestBoard().events[1]
    if (!event) throw new Error('Missing fixture')
    event.text = '  João 😀\r\narrived.\n\nLast line.  '
    event.notes = [{ id: 'range', from: 2, to: 19, text: 'Across lines', createdAt: event.createdAt, updatedAt: event.updatedAt }]
    const paragraphs = mapProseParagraphs(mapEventRuns(event, true))
    expect(paragraphs.map((line) => line.runs.map((run) => run.text).join(''))).toEqual(['João 😀', 'arrived. [Across lines]', 'Last line.'])
  })
})
