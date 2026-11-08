import { mount, type VueWrapper } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import TheStoryExportDialog from './TheStoryExportDialog.vue'
import { ExportMode, ExportPurpose } from '../../../shared/story-export.models'

let wrapper: VueWrapper | undefined

beforeEach(() => {
  Object.defineProperty(HTMLDialogElement.prototype, 'showModal', { configurable: true, value: function (this: HTMLDialogElement): void { this.open = true } })
  Object.defineProperty(HTMLDialogElement.prototype, 'close', { configurable: true, value: function (this: HTMLDialogElement): void { this.open = false } })
})
afterEach(() => { wrapper?.unmount(); wrapper = undefined; vi.restoreAllMocks() })

function render(mode: ExportMode = ExportMode.full): VueWrapper {
  wrapper = mount(TheStoryExportDialog, { props: { mode, projectTitle: 'Story', busy: false, error: null }, global: { stubs: { Teleport: true } }, attachTo: document.body })
  return wrapper
}

async function check(view: VueWrapper, label: string, value: boolean): Promise<void> {
  const control = view.findAll('label').find((item) => item.text().trim() === label)?.find('input')
  if (!control) throw new Error(`Missing control ${label}`)
  await control.setValue(value)
}

describe('export options dialog', () => {
  it.each(Object.values(ExportMode))('keeps outline numbering opt-in and submits it in %s mode', async (mode) => {
    const view = render(mode)
    const label = mode === ExportMode.full ? 'Number chains' : 'Number chains and titles'
    await view.get('select').setValue(ExportPurpose.competition)
    await view.get('form').trigger('submit')
    expect(view.emitted('submit')?.[0]?.[0]).toMatchObject({ numberOutline: false })
    await check(view, label, true)
    await view.get('select').setValue(ExportPurpose.editing)
    await view.get('form').trigger('submit')
    expect(view.emitted('submit')?.[1]?.[0]).toMatchObject({ mode, numberOutline: true, numberPages: false })
    view.unmount()
    wrapper = undefined
    const fresh = render(mode)
    await fresh.get('select').setValue(ExportPurpose.competition)
    await fresh.get('form').trigger('submit')
    expect(fresh.emitted('submit')?.[0]?.[0]).toMatchObject({ numberOutline: false })
  })

  it('starts numbering unchecked and retains it across purpose changes', async () => {
    const view = render()
    expect(view.text()).toContain('No page numbers.')
    expect(view.get('button[type="submit"]').attributes('disabled')).toBeDefined()
    await check(view, 'Number pages', true)
    await view.get('select').setValue(ExportPurpose.competition)
    expect(view.text()).toContain('Content pages numbered from 1. The title page is never numbered.')
    await view.get('form').trigger('submit')
    expect(view.emitted('submit')?.[0]?.[0]).toMatchObject({ mode: ExportMode.full, purpose: ExportPurpose.competition, numberPages: true, anonymous: true })
  })

  it('keeps titles mode fixed and hides description-only options', async () => {
    const view = render(ExportMode.titles)
    expect(view.text()).not.toContain('Include Notes')
    expect(view.text()).not.toContain('Include event titles')
    await view.get('select').setValue(ExportPurpose.legacy)
    await view.get('form').trigger('submit')
    expect(view.emitted('submit')?.[0]?.[0]).toMatchObject({ mode: ExportMode.titles, includeNotes: false, sceneBreaks: false })
  })

  it('cancels on Escape without exporting and blocks submission/cancellation while busy', async () => {
    const view = render()
    await view.get('select').setValue(ExportPurpose.editing)
    await view.setProps({ busy: true })
    await view.get('dialog').trigger('cancel')
    await view.get('form').trigger('submit')
    expect(view.emitted('close')).toBeUndefined()
    expect(view.emitted('submit')).toBeUndefined()
    await view.setProps({ busy: false })
    await view.get('dialog').trigger('cancel')
    expect(view.emitted('close')).toHaveLength(1)
  })

  it('restores focus to its launcher on removal', () => {
    const launcher = document.createElement('button')
    document.body.append(launcher)
    launcher.focus()
    render()
    wrapper?.unmount()
    wrapper = undefined
    expect(document.activeElement).toBe(launcher)
    launcher.remove()
  })

  it('shows export errors and resets numbering on a fresh dialog', async () => {
    const view = render()
    await check(view, 'Number pages', true)
    await view.setProps({ error: 'Access denied' })
    expect(view.get('[role="alert"]').text()).toBe('Access denied')
    view.unmount()
    wrapper = undefined
    expect(render().text()).toContain('No page numbers.')
  })
})
