import type { Editor } from '@tiptap/core'
import { closeHistory } from '@tiptap/pm/history'
import type { Node as ProseMirrorNode } from '@tiptap/pm/model'
import { TextMenuAction } from '../../../shared/spelling.contracts'
import { findNoteTarget, findWordRange, fromEventDocument, type NoteTarget, type WordRange } from './event-note.mapper'

export async function showEventTextMenu(
  editor: Editor, offset: number, noteId?: string, selection?: WordRange, requestId = 1, notesEnabled = true
): Promise<NoteTarget | null> {
  const document = editor.state.doc
  const content = fromEventDocument(document)
  const range = findWordRange(content.text, offset)
  const word = range ? content.text.slice(range.from, range.to) : ''
  const note = notesEnabled ? findNoteTarget(content, offset, noteId, selection) : null
  if (selection) editor.commands.setTextSelection({ from: selection.from + 1, to: selection.to + 1 })
  editor.view.focus()
  const result = await window.storyApi.showTextMenu({
    requestId,
    word: word.length <= 256 ? word : '',
    note: note ? note.note ? 'edit' : 'add' : null,
    hasSelection: !editor.state.selection.empty,
    canUndo: editor.can().undo(), canRedo: editor.can().redo()
  })
  // Menus can outlive an editor or a project switch; never apply an old range to new content.
  if (editor.isDestroyed || editor.state.doc !== document) return null
  if (result?.action === TextMenuAction.note) return note
  if (result?.action === TextMenuAction.undo) editor.commands.undo()
  if (result?.action === TextMenuAction.redo) editor.commands.redo()
  if (result?.action === TextMenuAction.replace && range) {
    replaceEventWord(editor, range, result.text)
  }
  return null
}

export function replaceEventWord(editor: Editor, range: WordRange, text: string): void {
  const from = range.from + 1
  const to = range.to + 1
  const replacement: ProseMirrorNode[] = []
  // Map annotation boundaries through the correction, including notes on only part of a word.
  editor.state.doc.nodesBetween(from, to, (node, position) => {
    if (!node.isText) return
    const start = Math.round((Math.max(from, position) - from) * text.length / (to - from))
    const end = Math.round((Math.min(to, position + node.nodeSize) - from) * text.length / (to - from))
    if (end > start) replacement.push(editor.schema.text(text.slice(start, end), node.marks))
  })
  editor.view.dispatch(closeHistory(editor.state.tr)
    .replaceWith(from, to, replacement)
    .setStoredMarks(null))
  editor.view.dispatch(closeHistory(editor.state.tr))
  editor.view.focus()
}
