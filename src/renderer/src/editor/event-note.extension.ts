import { Extension, Mark, Node, type Attribute, type Editor, type Extensions, type KeyboardShortcutCommand } from '@tiptap/core'
import StarterKit from '@tiptap/starter-kit'
import { closeHistory } from '@tiptap/pm/history'
import { Plugin } from '@tiptap/pm/state'
import type { DOMOutputSpec, TagParseRule } from '@tiptap/pm/model'
import { storyNoteSchema, type StoryNote } from '../../../shared/story.schemas'
import type { NoteTarget } from './event-note.mapper'

const EventNote = Mark.create({
  name: 'eventNote',
  inclusive: false,
  keepOnSplit: false,
  addAttributes(): Record<string, Attribute> {
    return {
      id: { default: null, rendered: false },
      text: { default: '', rendered: false },
      createdAt: { default: '', rendered: false },
      updatedAt: { default: '', rendered: false }
    }
  },
  renderHTML({ mark }): DOMOutputSpec {
    return ['span', { class: 'event-note-highlight', 'data-note-id': String(mark.attrs.id) }, 0]
  }
})

const EventDocument = Node.create({ name: 'doc', topNode: true, content: 'paragraph' })
const EventParagraph = Node.create({
  name: 'paragraph', content: 'text*', group: 'block', whitespace: 'pre',
  parseHTML(): TagParseRule[] { return [{ tag: 'p' }] },
  renderHTML(): DOMOutputSpec { return ['p', 0] }
})

const PlainEventText = Extension.create({
  name: 'plainEventText',
  priority: 1000,
  addKeyboardShortcuts(): Record<string, KeyboardShortcutCommand> {
    const newline = (): boolean => {
      this.editor.view.dispatch(this.editor.state.tr.insertText('\n').scrollIntoView())
      return true
    }
    return { Enter: newline, 'Shift-Enter': newline, 'Mod-Enter': newline }
  },
  addProseMirrorPlugins(): Plugin[] {
    return [new Plugin({
      props: {
        handlePaste(view, event): boolean {
          const text = event.clipboardData?.getData('text/plain')
          if (text === undefined) return false
          // Plain-text paste cannot duplicate annotation IDs from copied HTML.
          view.dispatch(view.state.tr.insertText(text).scrollIntoView())
          return true
        },
        handleDrop(): boolean { return true }
      }
    })]
  }
})

export function createEventEditorExtensions(): Extensions {
  return [
    StarterKit.configure({
      document: false, paragraph: false, hardBreak: false, trailingNode: false,
      bold: false, italic: false, underline: false, strike: false, code: false,
      codeBlock: false, blockquote: false, bulletList: false, orderedList: false,
      listItem: false, listKeymap: false, heading: false, horizontalRule: false,
      link: false, dropcursor: false, gapcursor: false
    }),
    EventDocument, EventParagraph, PlainEventText, EventNote
  ]
}

export function setEventNote(editor: Editor, note: StoryNote): void {
  const mark = editor.schema.marks.eventNote
  if (!mark) return
  // A single paragraph keeps persisted UTF-16 offsets one position behind editor positions.
  const transaction = closeHistory(editor.state.tr)
    .addMark(note.from + 1, note.to + 1, mark.create(note))
    .setStoredMarks(null)
  editor.view.dispatch(transaction)
  editor.view.dispatch(closeHistory(editor.state.tr))
}

export function saveEventNote(editor: Editor, target: NoteTarget, text: string): void {
  const timestamp = new Date().toISOString()
  setEventNote(editor, storyNoteSchema.parse({
    ...target.range, id: target.note?.id ?? crypto.randomUUID(), text,
    createdAt: target.note?.createdAt ?? timestamp, updatedAt: timestamp
  }))
}

export function removeEventNote(editor: Editor, note: StoryNote): void {
  const mark = editor.schema.marks.eventNote
  if (!mark) return
  editor.view.dispatch(closeHistory(editor.state.tr)
    .removeMark(note.from + 1, note.to + 1, mark)
    .setStoredMarks(null))
  editor.view.dispatch(closeHistory(editor.state.tr))
}
