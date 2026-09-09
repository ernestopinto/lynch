import type { JSONContent } from '@tiptap/core'
import type { Node as ProseMirrorNode } from '@tiptap/pm/model'
import { storyNoteSchema, type StoryNote } from '../../../shared/story.schemas'

export interface EventContent {
  text: string
  notes: StoryNote[]
}

export interface WordRange {
  from: number
  to: number
}

export interface NoteTarget {
  range: WordRange
  word: string
  note: StoryNote | null
}

export function findNoteTarget(content: EventContent, offset: number, noteId?: string, selection?: WordRange): NoteTarget | null {
  const selectedRange = selection && selection.from >= 0 && selection.to <= content.text.length &&
    selection.from < selection.to && offset >= selection.from && offset <= selection.to
    ? selection : undefined
  if (selectedRange && !content.text.slice(selectedRange.from, selectedRange.to).trim()) return null
  const word = selectedRange ?? findWordRange(content.text, offset)
  const existing = content.notes.find((note) => noteId
    ? note.id === noteId
    : word ? note.from < word.to && note.to > word.from : offset >= note.from && offset < note.to)
  const range = existing ?? word
  return range ? {
    range: { from: range.from, to: range.to },
    word: content.text.slice(range.from, range.to), note: existing ?? null
  } : null
}

export function findWordRange(text: string, offset: number): WordRange | null {
  const words = text.matchAll(/[\p{L}\p{N}\p{M}_]+(?:[-’'][\p{L}\p{N}\p{M}_]+)*/gu)
  for (const word of words) {
    const from = word.index
    const to = from + word[0].length
    if (offset >= from && offset <= to) return { from, to }
  }
  return null
}

export function toEventDocument(text: string, notes: readonly StoryNote[]): JSONContent {
  const content: JSONContent[] = []
  let cursor = 0
  for (const note of [...notes].sort((left, right) => left.from - right.from)) {
    if (note.from > cursor) content.push({ type: 'text', text: text.slice(cursor, note.from) })
    content.push({
      type: 'text', text: text.slice(note.from, note.to),
      marks: [{ type: 'eventNote', attrs: note }]
    })
    cursor = note.to
  }
  if (cursor < text.length) content.push({ type: 'text', text: text.slice(cursor) })
  return { type: 'doc', content: [{ type: 'paragraph', content }] }
}

export function fromEventDocument(document: ProseMirrorNode): EventContent {
  const notes: StoryNote[] = []
  let text = ''
  document.descendants((node) => {
    if (!node.isText) return
    const from = text.length
    text += node.text ?? ''
    const mark = node.marks.find((item) => item.type.name === 'eventNote')
    if (!mark) return
    const parsed = storyNoteSchema.safeParse({ ...mark.attrs, from, to: text.length })
    if (!parsed.success) return
    const previous = notes.at(-1)
    if (previous?.id === parsed.data.id && previous.to === from) {
      previous.to = text.length
    } else {
      notes.push(parsed.data)
    }
  })
  return { text, notes }
}
