<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type { NativeTextMenuContext } from '../../../shared/spelling.contracts'
import { EditorContent, useEditor } from '@tiptap/vue-3'
import type { StoryNote } from '../../../shared/story.schemas'
import { createEventEditorExtensions, removeEventNote, saveEventNote } from '../editor/event-note.extension'
import { findNoteTarget, fromEventDocument, toEventDocument, type EventContent, type NoteTarget, type WordRange } from '../editor/event-note.mapper'
import { showEventTextMenu } from '../editor/event-text-menu'
import NotePopover from './NotePopover.vue'
import TheEventNoteDialog from './TheEventNoteDialog.vue'

const props = withDefaults(defineProps<{
  text: string
  notes: StoryNote[]
  titleEditor?: boolean
  expandedTitle?: boolean
}>(), { titleEditor: false, expandedTitle: false })
const emit = defineEmits<{ change: [content: EventContent] }>()
const target = ref<NoteTarget | null>(null)
const hoveredNote = ref<StoryNote | null>(null)
let hoverElement: HTMLElement | null = null
let contextSelection: WordRange | undefined
let removeTextMenuListener: (() => void) | undefined

const editor = useEditor({
  extensions: createEventEditorExtensions(),
  content: toEventDocument(props.text, props.notes),
  enableInputRules: false,
  enablePasteRules: false,
  editorProps: {
    attributes: {
      'aria-label': props.titleEditor ? 'Event title' : 'Event text', role: 'textbox', 'aria-multiline': 'true',
      spellcheck: 'true', class: 'event-text-content'
    }
  },
  onUpdate({ editor: current }): void {
    clearHover()
    emit('change', fromEventDocument(current.state.doc))
  }
})

watch(() => [props.text, props.notes] as const, () => {
  const current = editor.value
  if (!current) return
  const content = fromEventDocument(current.state.doc)
  if (content.text === props.text && JSON.stringify(content.notes) === JSON.stringify(props.notes)) return
  closeDialog(false)
  current.commands.setContent(toEventDocument(props.text, props.notes), { emitUpdate: false })
})

function getRangeBounds(range: WordRange): DOMRect | null {
  const current = editor.value
  if (!current || current.isDestroyed) return null
  const start = current.view.domAtPos(range.from + 1)
  const end = current.view.domAtPos(range.to + 1)
  const selection = document.createRange()
  selection.setStart(start.node, start.offset)
  selection.setEnd(end.node, end.offset)
  return selection.getBoundingClientRect()
}

function dialogAnchor(): DOMRect | null {
  return target.value ? getRangeBounds(target.value.range) : null
}

function hoverAnchor(): DOMRect | null {
  return hoverElement?.isConnected ? hoverElement.getBoundingClientRect() : null
}

async function openTextMenu(offset: number, point?: { x: number; y: number }, noteId?: string, selection?: WordRange, requestId = 1): Promise<void> {
  const current = editor.value
  if (!current || target.value) return
  const content = fromEventDocument(current.state.doc)
  const selected = findNoteTarget(content, offset, noteId, selection)
  if (point && selected) {
    const bounds = getRangeBounds(selected.range)
    if (!bounds || point.x < bounds.left - 2 || point.x > bounds.right + 2 || point.y < bounds.top || point.y > bounds.bottom) {
      offset = -1
    }
  }
  clearHover()
  const note = await showEventTextMenu(current, offset, noteId, selection, requestId, !props.titleEditor)
  if (note) {
    target.value = note
    current.setEditable(false, false)
  }
}

function currentSelection(): WordRange | undefined {
  const selection = editor.value?.state.selection
  return selection && !selection.empty ? { from: selection.from - 1, to: selection.to - 1 } : undefined
}

function rememberContextSelection(event: PointerEvent): void {
  // Capture before the browser can collapse a selection on right-click.
  contextSelection = event.button === 2 ? currentSelection() : undefined
}

function onNativeContextMenu(context: NativeTextMenuContext): void {
  const current = editor.value
  if (!current) return
  const element = context.keyboard ? document.activeElement : document.elementFromPoint(context.x, context.y)
  if (!element || !current.view.dom.contains(element)) return
  const position = context.keyboard ? current.state.selection.from : current.view.posAtCoords({ left: context.x, top: context.y })?.pos
  const noteId = element.closest<HTMLElement>('[data-note-id]')?.dataset.noteId
  const selection = contextSelection ?? currentSelection()
  contextSelection = undefined
  if (position !== undefined) void openTextMenu(position - 1, context.keyboard ? undefined : context, noteId, selection, context.requestId)
}

function onKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape') {
    clearHover()
  }
}

function saveNote(text: string): void {
  const current = editor.value
  const selected = target.value
  if (!current || !selected) return
  saveEventNote(current, selected, text)
  closeDialog()
}

function deleteNote(): void {
  if (editor.value && target.value?.note) removeEventNote(editor.value, target.value.note)
  closeDialog()
}

function closeDialog(restoreFocus = true): void {
  const wasOpen = target.value !== null
  target.value = null
  editor.value?.setEditable(true, false)
  if (wasOpen && restoreFocus) editor.value?.view.focus()
}

function clearHover(): void {
  hoveredNote.value = null
  hoverElement = null
}

function onPointerOver(event: PointerEvent): void {
  if (target.value || !(event.target instanceof HTMLElement)) return
  const element = event.target.closest<HTMLElement>('[data-note-id]')
  hoverElement = element
  hoveredNote.value = props.notes.find((note) => note.id === element?.dataset.noteId) ?? null
}

onMounted(() => { removeTextMenuListener = window.storyApi.onTextMenuRequested(onNativeContextMenu) })
onBeforeUnmount(() => {
  removeTextMenuListener?.()
  editor.value?.destroy()
})
</script>

<template>
  <div
    class="event-text-editor nodrag nopan nowheel overflow-auto pr-2 leading-5"
    :class="titleEditor
      ? ['min-h-6 shrink-0 border-b border-amber-300 pb-1 text-sm font-bold focus-within:border-slate-700', expandedTitle ? '' : 'max-h-[40%]']
      : 'min-h-0 flex-1 text-xs'"
    @pointerdown.stop
    @pointerdown.capture="rememberContextSelection"
    @keydown.stop="onKeydown"
    @pointerover="onPointerOver"
    @pointerleave="clearHover"
    @blur.capture="clearHover"
  >
    <EditorContent :editor="editor" />
  </div>
  <TheEventNoteDialog
    v-if="target"
    :anchor="dialogAnchor"
    :word="target.word"
    :text="target.note?.text ?? ''"
    :existing="target.note !== null"
    @save="saveNote"
    @delete="deleteNote"
    @cancel="closeDialog()"
  />
  <NotePopover v-else-if="hoveredNote" :anchor="hoverAnchor" @dismiss="clearHover">
    <div role="tooltip" class="whitespace-pre-wrap break-words text-sm">{{ hoveredNote.text }}</div>
  </NotePopover>
</template>
