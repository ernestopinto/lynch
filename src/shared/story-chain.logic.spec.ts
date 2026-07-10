import { describe, expect, it } from 'vitest'
import {
  orderStoryChains,
  sortStoryChains,
  validateConnectorCandidate
} from './story-chain.logic'
import {
  StoryChainWarningType,
  type StoryBoard,
  type StoryChain,
  type StoryConnector,
  type StoryEvent,
  type StoryProject
} from './story.schemas'

const timestamp = '2026-01-01T00:00:00.000Z'
const project: StoryProject = { id: 'project', name: 'Project', createdAt: timestamp, updatedAt: timestamp }

function chain(id: string, order: number, projectId = project.id): StoryChain {
  return { id, projectId, name: id, order, createdAt: timestamp, updatedAt: timestamp }
}

function event(id: string, chainId = 'main', x = 0, y = 0): StoryEvent {
  return {
    id,
    chainId,
    title: id,
    text: `Text ${id}`,
    position: { x, y },
    createdAt: `${timestamp.slice(0, -5)}.${String(id.charCodeAt(0)).padStart(3, '0')}Z`,
    updatedAt: timestamp
  }
}

function connector(id: string, sourceEventId: string, targetEventId: string, chainId = 'main'): StoryConnector {
  return { id, chainId, sourceEventId, targetEventId, createdAt: timestamp, updatedAt: timestamp }
}

function board(events: StoryEvent[], connectors: StoryConnector[], chains: StoryChain[] = [chain('main', 0)]): StoryBoard {
  return { project, chains, events, connectors }
}

describe('story chain logic', () => {
  it('sorts chains by their explicit order', () => {
    expect(sortStoryChains([chain('second', 2), chain('first', 1)]).map((item) => item.id))
      .toEqual(['first', 'second'])
  })

  it('orders A -> B -> C by connector direction', () => {
    const result = orderStoryChains(board(
      [event('A'), event('B'), event('C')],
      [connector('ab', 'A', 'B'), connector('bc', 'B', 'C')]
    ))[0]

    expect(result?.events.map((item) => item.id)).toEqual(['A', 'B', 'C'])
    expect(result?.warnings).toEqual([])
  })

  it('ignores visual position when ordering events', () => {
    const result = orderStoryChains(board(
      [event('A', 'main', 0, 900), event('B', 'main', 0, 10), event('C', 'main', 0, 400)],
      [connector('ab', 'A', 'B'), connector('bc', 'B', 'C')]
    ))[0]

    expect(result?.events.map((item) => item.id)).toEqual(['A', 'B', 'C'])
  })

  it.each([
    ['duplicate outgoing', [connector('ab', 'A', 'B'), connector('ac', 'A', 'C')], StoryChainWarningType.branchingNotSupported],
    ['duplicate incoming', [connector('ac', 'A', 'C'), connector('bc', 'B', 'C')], StoryChainWarningType.mergingNotSupported],
    ['cycle', [connector('ab', 'A', 'B'), connector('ba', 'B', 'A')], StoryChainWarningType.cycleDetected],
    ['missing reference', [connector('ax', 'A', 'X')], StoryChainWarningType.missingEventReference]
  ])('detects %s', (_, connectors, warningType) => {
    const result = orderStoryChains(board([event('A'), event('B'), event('C')], connectors))[0]
    expect(result?.warnings.some((warning) => warning.type === warningType)).toBe(true)
  })

  it('detects a disconnected event', () => {
    const result = orderStoryChains(board(
      [event('A'), event('B'), event('C')],
      [connector('ab', 'A', 'B')]
    ))[0]
    expect(result?.warnings.some((warning) => warning.type === StoryChainWarningType.disconnectedEvents)).toBe(true)
  })

  it('detects a cross-chain connector', () => {
    const result = orderStoryChains(board(
      [event('A'), event('B', 'other')],
      [connector('ab', 'A', 'B')],
      [chain('main', 0), chain('other', 1)]
    ))[0]
    expect(result?.warnings.some((warning) => warning.type === StoryChainWarningType.crossChainConnector)).toBe(true)
  })

  it('accepts a valid connector and rejects branching, merging, cycles, and cross-chain links', () => {
    const base = board(
      [event('A'), event('B'), event('C'), event('D', 'other')],
      [connector('ab', 'A', 'B'), connector('bc', 'B', 'C')],
      [chain('main', 0), chain('other', 1)]
    )

    expect(validateConnectorCandidate(board([event('A'), event('B')], []), 'A', 'B').valid).toBe(true)
    expect(validateConnectorCandidate(base, 'A', 'C').valid).toBe(false)
    expect(validateConnectorCandidate(base, 'C', 'B').valid).toBe(false)
    expect(validateConnectorCandidate(base, 'C', 'A').valid).toBe(false)
    expect(validateConnectorCandidate(base, 'C', 'D').valid).toBe(false)
  })

  it('orders unrelated chains independently', () => {
    const result = orderStoryChains(board(
      [event('A'), event('B'), event('X', 'other'), event('Y', 'other')],
      [connector('ab', 'A', 'B'), connector('xy', 'X', 'Y', 'other')],
      [chain('main', 0), chain('other', 1)]
    ))

    expect(result[0]?.events.map((item) => item.id)).toEqual(['A', 'B'])
    expect(result[1]?.events.map((item) => item.id)).toEqual(['X', 'Y'])
    expect(result.flatMap((item) => item.warnings)).toEqual([])
  })
})
