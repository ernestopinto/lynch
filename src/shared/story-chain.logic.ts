import {
  StoryChainWarningType,
  type ConnectorValidationResult,
  type OrderedStoryChain,
  type StoryBoard,
  type StoryChain,
  type StoryChainWarning,
  type StoryConnector,
  type StoryEvent,
  type StoryPreviewSection
} from './story.schemas'

export function groupEventsByChain(events: StoryEvent[]): Map<string, StoryEvent[]> {
  return groupByChainId(events)
}

export function groupConnectorsByChain(connectors: StoryConnector[]): Map<string, StoryConnector[]> {
  return groupByChainId(connectors)
}

export function sortStoryChains(chains: StoryChain[]): StoryChain[] {
  return [...chains].sort((left, right) => left.order - right.order || left.name.localeCompare(right.name))
}

export function orderStoryChains(board: StoryBoard): OrderedStoryChain[] {
  const eventsByChain = groupEventsByChain(board.events)
  const connectorsByChain = groupConnectorsByChain(board.connectors)

  return sortStoryChains(board.chains).map((chain) => orderStoryChain(
    chain,
    eventsByChain.get(chain.id) ?? [],
    connectorsByChain.get(chain.id) ?? [],
    board.events
  ))
}

export function buildStoryPreview(board: StoryBoard): StoryPreviewSection[] {
  return orderStoryChains(board).map(({ chain, events, warnings }) => ({
    chain,
    paragraphs: events.map((event) => event.text.trim()).filter((text) => text.length > 0),
    warnings
  }))
}

export function validateConnectorCandidate(
  board: StoryBoard,
  sourceEventId: string,
  targetEventId: string
): ConnectorValidationResult {
  const source = board.events.find((event) => event.id === sourceEventId)
  const target = board.events.find((event) => event.id === targetEventId)
  const warnings: StoryChainWarning[] = []

  if (!source || !target) {
    warnings.push({
      type: StoryChainWarningType.missingEventReference,
      message: 'Both connector endpoints must reference existing events.',
      eventIds: [sourceEventId, targetEventId]
    })
    return { valid: false, warnings }
  }

  if (source.id === target.id) {
    warnings.push({
      type: StoryChainWarningType.cycleDetected,
      message: 'An event cannot connect to itself.',
      eventIds: [source.id]
    })
  }

  if (source.chainId !== target.chainId) {
    warnings.push({
      type: StoryChainWarningType.crossChainConnector,
      message: 'Connectors can only link events in the same chain.',
      eventIds: [source.id, target.id]
    })
  }

  const chainConnectors = board.connectors.filter((connector) => connector.chainId === source.chainId)
  const outgoing = chainConnectors.filter((connector) => connector.sourceEventId === source.id)
  const incoming = chainConnectors.filter((connector) => connector.targetEventId === target.id)

  if (outgoing.length > 0) {
    warnings.push({
      type: StoryChainWarningType.branchingNotSupported,
      message: 'The source event already has a next event. Branching is not supported.',
      eventIds: [source.id],
      connectorIds: outgoing.map((connector) => connector.id)
    })
  }

  if (incoming.length > 0) {
    warnings.push({
      type: StoryChainWarningType.mergingNotSupported,
      message: 'The target event already has a previous event. Merging is not supported.',
      eventIds: [target.id],
      connectorIds: incoming.map((connector) => connector.id)
    })
  }

  if (source.chainId === target.chainId && createsCycle(chainConnectors, source.id, target.id)) {
    warnings.push({
      type: StoryChainWarningType.cycleDetected,
      message: 'This connector would create a cycle.',
      eventIds: [source.id, target.id]
    })
  }

  return { valid: warnings.length === 0, warnings }
}

function orderStoryChain(
  chain: StoryChain,
  events: StoryEvent[],
  connectors: StoryConnector[],
  allEvents: StoryEvent[]
): OrderedStoryChain {
  if (events.length === 0) {
    return { chain, events: [], warnings: [] }
  }

  const warnings: StoryChainWarning[] = []
  const allEventsById = new Map(allEvents.map((event) => [event.id, event]))
  const chainEventIds = new Set(events.map((event) => event.id))
  const usableConnectors: StoryConnector[] = []

  for (const connector of connectors) {
    const source = allEventsById.get(connector.sourceEventId)
    const target = allEventsById.get(connector.targetEventId)

    if (!source || !target) {
      warnings.push({
        type: StoryChainWarningType.missingEventReference,
        message: 'A connector references an event that no longer exists.',
        eventIds: [connector.sourceEventId, connector.targetEventId],
        connectorIds: [connector.id]
      })
      continue
    }

    if (source.chainId !== chain.id || target.chainId !== chain.id || source.chainId !== target.chainId) {
      warnings.push({
        type: StoryChainWarningType.crossChainConnector,
        message: 'A connector links events outside its chain.',
        eventIds: [source.id, target.id],
        connectorIds: [connector.id]
      })
      continue
    }

    usableConnectors.push(connector)
  }

  const outgoing = groupConnectorsByEvent(usableConnectors, 'sourceEventId')
  const incoming = groupConnectorsByEvent(usableConnectors, 'targetEventId')

  addMultiplicityWarnings(outgoing, StoryChainWarningType.branchingNotSupported, warnings)
  addMultiplicityWarnings(incoming, StoryChainWarningType.mergingNotSupported, warnings)

  const cycleEventIds = findCycleEventIds(events, outgoing)
  if (cycleEventIds.length > 0) {
    warnings.push({
      type: StoryChainWarningType.cycleDetected,
      message: 'This chain contains a connector cycle.',
      eventIds: cycleEventIds
    })
  }

  const startEvents = events.filter((event) => (incoming.get(event.id)?.length ?? 0) === 0)
  if (startEvents.length === 0) {
    warnings.push({
      type: StoryChainWarningType.missingStartEvent,
      message: 'This chain has no clear starting event.',
      eventIds: events.map((event) => event.id)
    })
  } else if (startEvents.length > 1) {
    warnings.push({
      type: StoryChainWarningType.multipleStartEvents,
      message: 'This chain has multiple possible starting events.',
      eventIds: startEvents.map((event) => event.id)
    })
  }

  const orderedEvents: StoryEvent[] = []
  const visited = new Set<string>()
  let current: StoryEvent | undefined = sortEvents(startEvents)[0]

  while (current && !visited.has(current.id)) {
    orderedEvents.push(current)
    visited.add(current.id)
    const nextConnector = outgoing.get(current.id)?.[0]
    current = nextConnector ? allEventsById.get(nextConnector.targetEventId) : undefined
  }

  const disconnected = sortEvents(events.filter((event) => chainEventIds.has(event.id) && !visited.has(event.id)))
  if (disconnected.length > 0 && visited.size > 0) {
    warnings.push({
      type: StoryChainWarningType.disconnectedEvents,
      message: 'This chain contains events disconnected from its main path.',
      eventIds: disconnected.map((event) => event.id)
    })
  }

  orderedEvents.push(...disconnected)
  return { chain, events: orderedEvents, warnings }
}

function groupByChainId<T extends { chainId: string }>(items: T[]): Map<string, T[]> {
  const grouped = new Map<string, T[]>()
  for (const item of items) {
    const group = grouped.get(item.chainId) ?? []
    group.push(item)
    grouped.set(item.chainId, group)
  }
  return grouped
}

function groupConnectorsByEvent(
  connectors: StoryConnector[],
  key: 'sourceEventId' | 'targetEventId'
): Map<string, StoryConnector[]> {
  const grouped = new Map<string, StoryConnector[]>()
  for (const connector of connectors) {
    const eventId = connector[key]
    const group = grouped.get(eventId) ?? []
    group.push(connector)
    grouped.set(eventId, group)
  }
  return grouped
}

function addMultiplicityWarnings(
  groupedConnectors: Map<string, StoryConnector[]>,
  type: typeof StoryChainWarningType.branchingNotSupported | typeof StoryChainWarningType.mergingNotSupported,
  warnings: StoryChainWarning[]
): void {
  for (const [eventId, connectors] of groupedConnectors) {
    if (connectors.length > 1) {
      warnings.push({
        type,
        message: type === StoryChainWarningType.branchingNotSupported
          ? 'An event has multiple next events. Branching is not supported.'
          : 'An event has multiple previous events. Merging is not supported.',
        eventIds: [eventId],
        connectorIds: connectors.map((connector) => connector.id)
      })
    }
  }
}

function findCycleEventIds(
  events: StoryEvent[],
  outgoing: Map<string, StoryConnector[]>
): string[] {
  const visited = new Set<string>()
  const active = new Set<string>()
  const cycleIds = new Set<string>()

  function visit(eventId: string): void {
    if (active.has(eventId)) {
      cycleIds.add(eventId)
      return
    }
    if (visited.has(eventId)) {
      return
    }

    active.add(eventId)
    for (const connector of outgoing.get(eventId) ?? []) {
      if (active.has(connector.targetEventId)) {
        cycleIds.add(eventId)
        cycleIds.add(connector.targetEventId)
      } else {
        visit(connector.targetEventId)
        if (cycleIds.has(connector.targetEventId)) {
          cycleIds.add(eventId)
        }
      }
    }
    active.delete(eventId)
    visited.add(eventId)
  }

  for (const event of events) {
    visit(event.id)
  }
  return [...cycleIds]
}

function createsCycle(connectors: StoryConnector[], sourceEventId: string, targetEventId: string): boolean {
  if (sourceEventId === targetEventId) {
    return true
  }

  const outgoing = groupConnectorsByEvent(connectors, 'sourceEventId')
  const pending = [targetEventId]
  const visited = new Set<string>()

  while (pending.length > 0) {
    const eventId = pending.shift()
    if (!eventId || visited.has(eventId)) {
      continue
    }
    if (eventId === sourceEventId) {
      return true
    }
    visited.add(eventId)
    pending.push(...(outgoing.get(eventId) ?? []).map((connector) => connector.targetEventId))
  }
  return false
}

function sortEvents(events: StoryEvent[]): StoryEvent[] {
  return [...events].sort((left, right) =>
    left.createdAt.localeCompare(right.createdAt) || left.id.localeCompare(right.id)
  )
}
