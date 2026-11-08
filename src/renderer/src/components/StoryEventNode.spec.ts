import { mount, flushPromises } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import StoryEventNode from './StoryEventNode.vue'
import EventTextEditor from './EventTextEditor.vue'
import { createExportTestBoard } from '../../../shared/testing/story-export.fixture'

const mocks = vi.hoisted(() => ({ updateEventTitle: vi.fn(), updateNodeInternals: vi.fn() }))
vi.mock('../stores/story-board.store', () => ({ useStoryBoardStore: () => ({ ...mocks }) }))
vi.mock('@vue-flow/core', () => ({
  Handle: { template: '<span />' }, Position: { Left: 'left', Right: 'right' },
  useVueFlow: () => ({ updateNodeInternals: mocks.updateNodeInternals, viewport: { value: { zoom: 1 } } })
}))

describe('event title integration', () => {
  it('routes multiline title changes to the store and retains the editor when descriptions are hidden', async () => {
    const event = createExportTestBoard().events[0]
    if (!event) throw new Error('Missing fixture')
    const data = { event, chainName: 'Chain', chainColor: '#ffffff' }
    const view = mount(StoryEventNode, {
      props: { id: event.id, data, selected: false },
      global: { stubs: { EventTextEditor: true } }
    })
    const editors = view.findAllComponents(EventTextEditor)
    expect(editors).toHaveLength(2)
    expect(editors[0]?.props('titleEditor')).toBe(true)
    editors[0]?.vm.$emit('change', { text: 'First\nSecond', notes: [] })
    expect(mocks.updateEventTitle).toHaveBeenCalledWith(event.id, 'First\nSecond')
    await view.setProps({ data: { ...data, event: { ...event, title: 'First\nSecond' } }, hideDescription: true })
    await flushPromises()
    expect(view.findAllComponents(EventTextEditor)).toHaveLength(1)
    expect(view.findComponent(EventTextEditor).props('expandedTitle')).toBe(true)
    expect(mocks.updateNodeInternals).toHaveBeenCalledWith([event.id])
    view.unmount()
  })
})
