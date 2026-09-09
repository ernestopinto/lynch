import { Editor } from '@tiptap/core'
import { afterEach, describe, expect, it } from 'vitest'
import { storyEventSchema, type StoryNote } from '../../../shared/story.schemas'
import { createEventEditorExtensions, removeEventNote, setEventNote } from './event-note.extension'
import { findNoteTarget, findWordRange, fromEventDocument, toEventDocument } from './event-note.mapper'

const timestamp = '2026-09-06T12:00:00.000Z'
const note: StoryNote = { id: 'note-1', from: 6, to: 12, text: 'Inspector', createdAt: timestamp, updatedAt: timestamp }
let editor: Editor | undefined

function createEditor(text = 'Paula Márcio João', notes: StoryNote[] = [note]): Editor {
  editor = new Editor({
    extensions: createEventEditorExtensions(), content: toEventDocument(text, notes)
  })
  return editor
}

afterEach(() => editor?.destroy())

describe('event annotations', () => {
  it('round-trips exact whitespace, Portuguese text and the correct repeated occurrence', () => {
    const text = 'Márcio\r\n  Márcio\nJoão 👋'
    const second = { ...note, from: 10, to: 16 }
    const current = createEditor(text, [second])
    expect(fromEventDocument(current.state.doc)).toEqual({ text, notes: [second] })
    expect(current.view.dom.querySelectorAll('[data-note-id]')).toHaveLength(1)
  })

  it('moves a note when text is inserted before it', () => {
    const current = createEditor()
    current.view.dispatch(current.state.tr.insertText('Olá ', 1))
    expect(fromEventDocument(current.state.doc).notes).toEqual([{ ...note, from: 10, to: 16 }])
  })

  it('extends a note for edits within its word', () => {
    const current = createEditor()
    current.view.dispatch(current.state.tr.insertText('X', 9))
    expect(fromEventDocument(current.state.doc).notes).toEqual([{ ...note, to: 13 }])
  })

  it('keeps a newly saved annotation intact when typing at the existing caret inside it', () => {
    const current = createEditor('Paula Márcio João', [])
    current.commands.setTextSelection(9)
    setEventNote(current, note)
    current.view.dispatch(current.state.tr.insertText('X'))
    expect(fromEventDocument(current.state.doc).notes).toEqual([{ ...note, to: 13 }])
  })

  it.each([6, 12])('does not extend the highlight when typing at boundary %i', (offset) => {
    const current = createEditor()
    current.view.dispatch(current.state.tr.insertText('X', offset + 1))
    const actual = fromEventDocument(current.state.doc).notes[0]
    expect(actual && actual.to - actual.from).toBe(6)
    expect(actual?.from).toBe(offset === 6 ? 7 : 6)
  })

  it('removes a fully deleted annotation and restores it with undo', () => {
    const current = createEditor()
    current.view.dispatch(current.state.tr.delete(7, 13))
    expect(fromEventDocument(current.state.doc).notes).toEqual([])
    current.commands.undo()
    expect(fromEventDocument(current.state.doc).notes).toEqual([note])
    current.commands.redo()
    expect(fromEventDocument(current.state.doc).notes).toEqual([])
  })

  it('adds, edits and deletes notes as separate undo steps without changing story text', () => {
    const current = createEditor('Paula Márcio João', [])
    setEventNote(current, note)
    setEventNote(current, { ...note, text: 'Updated' })
    expect(fromEventDocument(current.state.doc).notes[0]?.text).toBe('Updated')
    current.commands.undo()
    expect(fromEventDocument(current.state.doc).notes).toEqual([note])
    removeEventNote(current, note)
    expect(fromEventDocument(current.state.doc)).toEqual({ text: 'Paula Márcio João', notes: [] })
    current.commands.undo()
    expect(fromEventDocument(current.state.doc).notes).toEqual([note])
  })

  it('inserts newlines inside the single paragraph and retains valid note ranges', () => {
    const current = createEditor()
    current.commands.setTextSelection(9)
    current.commands.keyboardShortcut('Enter')
    expect(current.state.doc.childCount).toBe(1)
    expect(fromEventDocument(current.state.doc)).toEqual({
      text: 'Paula Má\nrcio João', notes: [{ ...note, to: 13 }]
    })
  })

  it('pastes plain text without copying foreign note marks', () => {
    const current = createEditor()
    current.commands.setTextSelection(current.state.doc.content.size - 1)
    const paste = new Event('paste', { bubbles: true, cancelable: true })
    Object.defineProperty(paste, 'clipboardData', { value: { getData: (type: string): string => type === 'text/plain' ? '\nMárcio' : '<span data-note-id="note-1">Márcio</span>' } })
    current.view.dom.dispatchEvent(paste)
    expect(fromEventDocument(current.state.doc)).toEqual({ text: 'Paula Márcio João\nMárcio', notes: [note] })
  })

  it('treats note and story HTML as plain text', () => {
    const current = createEditor('<script>alert(1)</script>', [])
    setEventNote(current, { ...note, from: 1, to: 7, text: '<img src=x onerror=alert(1)>' })
    expect(current.view.dom.querySelector('script, img')).toBeNull()
    expect(current.view.dom.querySelector('[data-note-id]')?.textContent).toBe('script')
  })
})

describe('word ranges and validation', () => {
  it('uses the selected phrase across lines and ignores selections when clicking outside them', () => {
    const content = { text: 'ela não contou\ntudo a João', notes: [] }
    expect(findNoteTarget(content, 8, undefined, { from: 0, to: 19 })).toMatchObject({
      range: { from: 0, to: 19 }, word: 'ela não contou\ntudo', note: null
    })
    expect(findNoteTarget(content, 23, undefined, { from: 0, to: 19 })?.word).toBe('João')
    expect(findNoteTarget({ text: '  \n  ', notes: [] }, 2, undefined, { from: 0, to: 5 })).toBeNull()
  })

  it('opens an intersecting existing note without overwriting it with a phrase note', () => {
    expect(findNoteTarget({ text: 'Paula Márcio João', notes: [note] }, 2, undefined, { from: 0, to: 17 })?.note).toEqual(note)
  })

  it('reopens the existing note at its right edge or when its word has an unmarked prefix', () => {
    const content = { text: 'Paula Márcio João', notes: [note] }
    expect(findNoteTarget(content, 12)?.note).toEqual(note)
    expect(findNoteTarget({ text: 'Paula XMárcio João', notes: [{ ...note, from: 7, to: 13 }] }, 6)?.note?.id).toBe(note.id)
  })
  it('recognizes accented words and hyphenated names', () => {
    expect(findWordRange('Olá, Márcio! ex-inspector', 7)).toEqual({ from: 5, to: 11 })
    expect(findWordRange('Olá, Márcio! ex-inspector', 18)).toEqual({ from: 13, to: 25 })
    expect(findWordRange('  ', 1)).toBeNull()
  })

  it('accepts legacy events and rejects invalid, duplicate and overlapping annotations', () => {
    const event = { id: 'event', chainId: 'chain', title: '', text: 'Paula Márcio João', position: { x: 0, y: 0 }, createdAt: timestamp, updatedAt: timestamp }
    expect(storyEventSchema.safeParse(event).success).toBe(true)
    for (const notes of [[{ ...note, to: 100 }], [{ ...note, from: 12 }], [note, note], [note, { ...note, id: 'other', from: 8 }]]) {
      expect(storyEventSchema.safeParse({ ...event, notes }).success).toBe(false)
    }
  })
})
