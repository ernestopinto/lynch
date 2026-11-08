import { mount, flushPromises, type VueWrapper } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { EventContent } from '../editor/event-note.mapper'
import EventTextEditor from './EventTextEditor.vue'
import { EditorContent } from '@tiptap/vue-3'
import type { StoryApi } from '../../../shared/contracts'
import type { NativeTextMenuContext } from '../../../shared/spelling.contracts'

let wrapper: VueWrapper | undefined
let nativeMenu: (context: NativeTextMenuContext) => void
const bounds = { x: 40, y: 100, left: 40, right: 120, top: 100, bottom: 120, width: 80, height: 20, toJSON: (): object => ({}) }
const originalRangeBounds = Object.getOwnPropertyDescriptor(Range.prototype, 'getBoundingClientRect')

beforeEach(() => {
  window.storyApi = {
    showTextMenu: vi.fn().mockResolvedValue({ action: 'note' }),
    onTextMenuRequested: vi.fn((callback: (context: NativeTextMenuContext) => void) => { nativeMenu = callback; return vi.fn() })
  } as unknown as StoryApi
  Object.defineProperty(Range.prototype, 'getBoundingClientRect', { configurable: true, value: (): DOMRect => bounds })
})
afterEach(() => {
  wrapper?.unmount()
  document.body.innerHTML = ''
  if (originalRangeBounds) Object.defineProperty(Range.prototype, 'getBoundingClientRect', originalRangeBounds)
  else Reflect.deleteProperty(Range.prototype, 'getBoundingClientRect')
  vi.restoreAllMocks()
})

async function openEditor(): Promise<void> {
  wrapper = mount(EventTextEditor, { props: { text: 'Márcio arrived', notes: [] }, attachTo: document.body })
  await flushPromises()
  openKeyboardMenu()
  await flushPromises()
}

function openKeyboardMenu(): void {
  const textbox = document.querySelector<HTMLElement>('[role="textbox"]')
  textbox?.focus()
  nativeMenu({ requestId: 1, x: 60, y: 110, keyboard: true })
}

describe('event note popup', () => {
  it('edits multiline titles with spelling enabled and correction undo, without offering notes', async () => {
    wrapper = mount(EventTextEditor, { props: { text: 'teh title', notes: [], titleEditor: true }, attachTo: document.body })
    await flushPromises()
    const textbox = wrapper.get('[aria-label="Event title"]')
    expect(textbox.attributes('aria-multiline')).toBe('true')
    expect(textbox.attributes('spellcheck')).toBe('true')
    const current = wrapper.findComponent(EditorContent).props('editor')
    if (!current) throw new Error('Editor missing')
    current.view.setProps({ handleScrollToSelection: () => true })
    current.commands.setTextSelection(10)
    current.commands.keyboardShortcut('Enter')
    current.commands.insertContent('Second line')
    expect(wrapper.emitted<[EventContent]>('change')?.at(-1)?.[0].text).toBe('teh title\nSecond line')
    current.commands.setTextSelection(2)
    vi.mocked(window.storyApi.showTextMenu).mockResolvedValue({ action: 'replace', text: 'the' })
    openKeyboardMenu()
    await flushPromises()
    expect(window.storyApi.showTextMenu).toHaveBeenLastCalledWith(expect.objectContaining({ word: 'teh', note: null }))
    expect(wrapper.emitted<[EventContent]>('change')?.at(-1)?.[0]).toMatchObject({ text: 'the title\nSecond line', notes: [] })
    vi.mocked(window.storyApi.showTextMenu).mockResolvedValue({ action: 'undo' })
    openKeyboardMenu()
    await flushPromises()
    expect(wrapper.emitted<[EventContent]>('change')?.at(-1)?.[0].text).toBe('teh title\nSecond line')
    expect(wrapper.find('[role="dialog"]').exists()).toBe(false)
    await wrapper.setProps({ text: 'Loaded\nfrom saved project' })
    expect(textbox.text()).toBe('Loaded\nfrom saved project')
  })

  it.each(['right-click', 'keyboard'])('annotates the full selected phrase using %s', async (interaction) => {
    wrapper = mount(EventTextEditor, { props: { text: 'Márcio arrived', notes: [] }, attachTo: document.body })
    await flushPromises()
    const current = wrapper.findComponent(EditorContent).props('editor')
    if (!current) throw new Error('Editor missing')
    current.commands.setTextSelection({ from: 1, to: 15 })
    const textbox = wrapper.get('[role="textbox"]')
    if (interaction === 'right-click') {
      vi.spyOn(current.view, 'posAtCoords').mockReturnValue({ pos: 4, inside: 0 })
      textbox.element.dispatchEvent(new MouseEvent('pointerdown', { button: 2, bubbles: true }))
      current.commands.setTextSelection(4)
      const contextEvent = new MouseEvent('contextmenu', { clientX: 60, clientY: 110, bubbles: true, cancelable: true })
      textbox.element.dispatchEvent(contextEvent)
      expect(contextEvent.defaultPrevented).toBe(false)
      Object.defineProperty(document, 'elementFromPoint', { configurable: true, value: (): Element => textbox.element })
      nativeMenu({ requestId: 1, x: 60, y: 110, keyboard: false })
    } else {
      openKeyboardMenu()
    }
    await flushPromises()
    expect(document.querySelector('[role="dialog"]')?.textContent).toContain('Márcio arrived')
    const input = document.querySelector<HTMLTextAreaElement>('[aria-label="Note text"]')
    if (!input) throw new Error('Note field missing')
    input.value = 'A note on the entire phrase'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    await flushPromises()
    document.querySelector<HTMLButtonElement>('[role="dialog"] button[type="submit"]')?.click()
    await flushPromises()
    expect(wrapper.emitted<[EventContent]>('change')?.[0]?.[0].notes[0]).toMatchObject({ from: 0, to: 14, text: 'A note on the entire phrase' })
    expect(document.querySelector('[data-note-id]')?.textContent).toBe('Márcio arrived')
  })

  it('opens from the keyboard, focuses the note field and emits only when OK is clicked', async () => {
    await openEditor()
    const textarea = document.querySelector<HTMLTextAreaElement>('[aria-label="Note text"]')
    expect(textarea).toBe(document.activeElement)
    const submit = document.querySelector<HTMLButtonElement>('button[type="submit"]')
    expect(submit?.disabled).toBe(true)
    if (!textarea) throw new Error('Note field missing')
    textarea.value = '  Important inspector  '
    textarea.dispatchEvent(new Event('input', { bubbles: true }))
    await flushPromises()
    expect(wrapper?.emitted('change')).toBeUndefined()
    submit?.click()
    await flushPromises()
    const result = wrapper?.emitted<[EventContent]>('change')?.[0]?.[0]
    expect(result?.text).toBe('Márcio arrived')
    expect(result?.notes[0]).toMatchObject({ from: 0, to: 6, text: 'Important inspector' })
    expect(document.querySelector('[role="dialog"]')).toBeNull()
    expect(document.querySelector('[data-note-id]')?.textContent).toBe('Márcio')
  })

  it('cancels with Escape without changing the event', async () => {
    await openEditor()
    document.querySelector('textarea')?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await flushPromises()
    expect(wrapper?.emitted('change')).toBeUndefined()
    expect(document.querySelector('[role="dialog"]')).toBeNull()
  })

  it('shows note text safely on hover and lets the user edit or delete it', async () => {
    const timestamp = '2026-09-06T12:00:00.000Z'
    wrapper = mount(EventTextEditor, { props: {
      text: 'Márcio arrived', notes: [{ id: 'note', from: 0, to: 6, text: '<b>Inspector</b>', createdAt: timestamp, updatedAt: timestamp }]
    }, attachTo: document.body })
    await flushPromises()
    await wrapper.get('[data-note-id]').trigger('pointerover')
    expect(document.querySelector('[role="tooltip"]')?.textContent).toBe('<b>Inspector</b>')
    expect(document.querySelector('[role="tooltip"] b')).toBeNull()
    openKeyboardMenu()
    await flushPromises()
    expect(document.querySelector<HTMLTextAreaElement>('textarea')?.value).toBe('<b>Inspector</b>')
    const remove = [...document.querySelectorAll('button')].find((button) => button.textContent === 'Delete note')
    remove?.click()
    await flushPromises()
    expect(wrapper.emitted<[EventContent]>('change')?.[0]?.[0]).toEqual({ text: 'Márcio arrived', notes: [] })
    expect(document.querySelector('[data-note-id]')).toBeNull()
  })
})
