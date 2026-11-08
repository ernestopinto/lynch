// @vitest-environment node
import { inflateRawSync } from 'node:zlib'
import { Packer } from 'docx'
import { describe, expect, it } from 'vitest'
import type { StoryBoard } from '../../shared/story.schemas'
import { buildStoryDocument } from './story-document.mapper'
import { createExportOptions } from '../../shared/story-export.mapper'
import { ExportMode, ExportPurpose } from '../../shared/story-export.models'

function documentXml(zip: Buffer): string {
  for (let offset = 0; offset < zip.length - 46; offset += 1) {
    if (zip.readUInt32LE(offset) !== 0x02014b50) continue
    const nameLength = zip.readUInt16LE(offset + 28)
    const name = zip.subarray(offset + 46, offset + 46 + nameLength).toString()
    if (name !== 'word/document.xml') continue
    const size = zip.readUInt32LE(offset + 20)
    const localOffset = zip.readUInt32LE(offset + 42)
    const start = localOffset + 30 + zip.readUInt16LE(localOffset + 26) + zip.readUInt16LE(localOffset + 28)
    const data = zip.subarray(start, start + size)
    return (zip.readUInt16LE(offset + 10) === 8 ? inflateRawSync(data) : data).toString('utf8')
  }
  throw new Error('Missing Word document XML')
}

describe('story document export', () => {
  it('exports only titles in chain and connector order, including events without descriptions', async () => {
    const timestamps = { createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z' }
    const board: StoryBoard = {
      project: { id: 'project', name: 'Story', ...timestamps },
      chains: [
        { id: 'last', projectId: 'project', name: 'Last chapter', order: 1, ...timestamps },
        { id: 'first', projectId: 'project', name: 'Prólogo & início', order: 0, ...timestamps }
      ],
      events: [
        { id: 'second', chainId: 'first', title: 'Second event', text: 'Excluded description', position: { x: 0, y: 0 }, ...timestamps,
          notes: [{ id: 'note', from: 0, to: 8, text: 'Excluded note', ...timestamps }] },
        { id: 'first', chainId: 'first', title: 'João <arrives>', text: '', position: { x: 500, y: 0 }, ...timestamps },
        { id: 'last', chainId: 'last', title: 'Final event', text: '', position: { x: 0, y: 0 }, ...timestamps }
      ],
      connectors: [{ id: 'link', chainId: 'first', sourceEventId: 'first', targetEventId: 'second', ...timestamps }]
    }
    const xml = documentXml(await Packer.toBuffer(buildStoryDocument(board, createExportOptions(ExportMode.titles, board.project.name, ExportPurpose.legacy))))
    const text = [...xml.matchAll(/<w:t[^>]*>(.*?)<\/w:t>/gs)].map((match) => match[1])
    expect(text).toEqual(['Prólogo &amp; início', 'João &lt;arrives&gt;', 'Second event', 'Last chapter', 'Final event'])
    expect(xml).not.toContain('Excluded description')
    expect(xml).not.toContain('Excluded note')
  })

  it('inserts sorted notes after their selections with italic brackets and preserves surrounding text', async () => {
    const timestamps = { createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z' }
    const board: StoryBoard = {
      project: { id: 'project', name: 'Story', ...timestamps },
      chains: [{ id: 'chain', projectId: 'project', name: 'Chapter', order: 0, ...timestamps }],
      events: [{
        id: 'event', chainId: 'chain', title: '', text: '  Diana met João.\nThe end.  ',
        position: { x: 0, y: 0 }, ...timestamps,
        notes: [
          { id: 'second', from: 12, to: 16, text: 'Suspect', ...timestamps },
          { id: 'first', from: 2, to: 7, text: 'Inspector & friend\nCheck later', ...timestamps }
        ]
      }],
      connectors: []
    }
    const xml = documentXml(await Packer.toBuffer(buildStoryDocument(board, { ...createExportOptions(ExportMode.full, board.project.name, ExportPurpose.legacy), includeNotes: true })))
    const runs = [...xml.matchAll(/<w:r>(.*?)<\/w:r>/gs)].map((match) => ({
      text: [...(match[1] ?? '').matchAll(/<w:t[^>]*>(.*?)<\/w:t>/gs)].map((text) => text[1]).join(''),
      italic: (match[1] ?? '').includes('<w:i/>')
    }))
    expect(runs.filter((run) => run.italic).map((run) => run.text)).toEqual([
      ' [Inspector &amp; friend', 'Check later]', ' [Suspect]'
    ])
    expect(runs.map((run) => run.text).join('')).toBe(
      'ChapterDiana [Inspector &amp; friendCheck later] met João [Suspect].The end.'
    )
    expect(xml.match(/<w:br\/>/g)).toHaveLength(2)

    const withoutNotes = documentXml(await Packer.toBuffer(buildStoryDocument(board, createExportOptions(ExportMode.full, board.project.name, ExportPurpose.legacy))))
    expect(withoutNotes).toContain('Diana met João.')
    expect(withoutNotes).not.toContain('Inspector')
    expect(withoutNotes).not.toContain('Suspect')
    expect(board.events[0]?.notes?.[0]?.id).toBe('second')
  })

  it('writes ordered chain headings and Unicode text into a valid docx package', async () => {
    const timestamps = { createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z' }
    const board: StoryBoard = {
      project: { id: 'project', name: 'Story', ...timestamps },
      chains: [
        { id: 'first', projectId: 'project', name: 'First', order: 0, ...timestamps },
        { id: 'second', projectId: 'project', name: 'Second', order: 1, ...timestamps }
      ],
      events: [{ id: 'event', chainId: 'first', title: '', text: '', position: { x: 0, y: 0 }, ...timestamps }],
      connectors: []
    }
    const first = board.chains[0]
    const second = board.chains[1]
    const event = board.events[0]
    if (!first || !second || !event) throw new Error('Missing demo fixtures')
    first.name = 'Prólogo & início'
    second.name = 'Último capítulo'
    first.order = 1
    second.order = 0
    event.text = 'Diana <Beatriz> — ação\nOutra linha 😀'
    event.title = 'DO NOT EXPORT EVENT TITLE'
    const xml = documentXml(await Packer.toBuffer(buildStoryDocument(board, createExportOptions(ExportMode.full, board.project.name, ExportPurpose.legacy))))
    expect(xml.indexOf('Último capítulo')).toBeLessThan(xml.indexOf('Prólogo &amp; início'))
    expect(xml).toContain('Diana &lt;Beatriz&gt; — ação')
    expect(xml).toContain('Outra linha 😀')
    expect(xml).toContain('<w:br/>')
    expect(xml).toContain('Heading1')
    expect(xml).not.toContain('DO NOT EXPORT EVENT TITLE')
  })
})
