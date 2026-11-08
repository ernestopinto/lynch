import { Editor } from '@tiptap/core'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { StoryApi } from '../../../shared/contracts'
import type { TextMenuResult } from '../../../shared/spelling.contracts'
import { createEventEditorExtensions } from './event-note.extension'
import { fromEventDocument, toEventDocument } from './event-note.mapper'
import { showEventTextMenu } from './event-text-menu'

let editor: Editor | undefined
afterEach(() => editor?.destroy())

function createEditor(): Editor {
  editor = new Editor({
    extensions: createEventEditorExtensions(),
    content: toEventDocument('teh story', [{
      id: 'note', from: 0, to: 3, text: 'Keep this note',
      createdAt: '2026-09-20T00:00:00.000Z', updatedAt: '2026-09-20T00:00:00.000Z'
    }, {
      id: 'later', from: 4, to: 9, text: 'Later note',
      createdAt: '2026-09-20T00:00:00.000Z', updatedAt: '2026-09-20T00:00:00.000Z'
    }])
  })
  return editor
}

describe('event spelling menu', () => {
  it('preserves an annotation beginning inside the corrected word', async () => {
    const current = createEditor()
    const content = fromEventDocument(current.state.doc)
    current.commands.setContent(toEventDocument(content.text, content.notes.map((note) =>
      note.id === 'note' ? { ...note, from: 1 } : note)))
    window.storyApi = { showTextMenu: vi.fn().mockResolvedValue({ action: 'replace', text: 'their' }) } as unknown as StoryApi
    await showEventTextMenu(current, 1)
    expect(fromEventDocument(current.state.doc).notes[0]).toMatchObject({ id: 'note', from: 2, to: 5 })
  })
  it('replaces only the clicked word, preserves notes, and supports undo and redo', async () => {
    const current = createEditor()
    const change = vi.fn()
    current.on('update', change)
    window.storyApi = { showTextMenu: vi.fn().mockResolvedValue({ action: 'replace', text: 'their' }) } as unknown as StoryApi
    await showEventTextMenu(current, 1)
    expect(fromEventDocument(current.state.doc)).toMatchObject({
      text: 'their story', notes: [{ id: 'note', from: 0, to: 5 }, { id: 'later', from: 6, to: 11 }]
    })
    expect(change).toHaveBeenCalledTimes(1)
    vi.mocked(window.storyApi.showTextMenu).mockResolvedValue({ action: 'undo' })
    await showEventTextMenu(current, 1)
    expect(fromEventDocument(current.state.doc).text).toBe('teh story')
    vi.mocked(window.storyApi.showTextMenu).mockResolvedValue({ action: 'redo' })
    await showEventTextMenu(current, 1)
    expect(fromEventDocument(current.state.doc).text).toBe('their story')
  })

  it('ignores a correction after content changes while the menu is open', async () => {
    const current = createEditor()
    let resolveMenu: (result: TextMenuResult) => void = (): void => {}
    window.storyApi = { showTextMenu: vi.fn(() => new Promise<TextMenuResult>((resolve) => { resolveMenu = resolve })) } as unknown as StoryApi
    const pending = showEventTextMenu(current, 1)
    current.commands.setContent(toEventDocument('Another event', []))
    resolveMenu({ action: 'replace', text: 'the' })
    await pending
    expect(fromEventDocument(current.state.doc).text).toBe('Another event')
  })

  it('dismisses without changing text or opening a note', async () => {
    const current = createEditor()
    window.storyApi = { showTextMenu: vi.fn().mockResolvedValue(null) } as unknown as StoryApi
    expect(await showEventTextMenu(current, 1)).toBeNull()
    expect(fromEventDocument(current.state.doc).text).toBe('teh story')
  })
})
