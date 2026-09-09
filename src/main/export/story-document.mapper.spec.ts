// @vitest-environment node
import { inflateRawSync } from 'node:zlib'
import { Packer } from 'docx'
import { describe, expect, it } from 'vitest'
import type { StoryBoard } from '../../shared/story.schemas'
import { buildStoryDocument } from './story-document.mapper'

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
    const xml = documentXml(await Packer.toBuffer(buildStoryDocument(board)))
    expect(xml.indexOf('Último capítulo')).toBeLessThan(xml.indexOf('Prólogo &amp; início'))
    expect(xml).toContain('Diana &lt;Beatriz&gt; — ação')
    expect(xml).toContain('Outra linha 😀')
    expect(xml).toContain('<w:br/>')
    expect(xml).toContain('Heading1')
    expect(xml).not.toContain('DO NOT EXPORT EVENT TITLE')
  })
})
