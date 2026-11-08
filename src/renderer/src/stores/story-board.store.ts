import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { MarkerType, Position, type Edge, type Node } from '@vue-flow/core'
import {
  buildStoryPreview,
  orderStoryChains,
  sortStoryChains,
  validateConnectorCandidate
} from '../../../shared/story-chain.logic'
import {
  DEFAULT_STORY_EVENT_DIMENSIONS,
  MIN_STORY_EVENT_DIMENSIONS,
  type ConnectorValidationResult,
  type StoryBoard,
  type StoryChain,
  type StoryChainWarning,
  type StoryConnector,
  type StoryDimensions,
  type StoryEvent,
  type StoryNote,
  type StoryProject,
  type StoryPosition
} from '../../../shared/story.schemas'
import { createDemoStoryBoard } from '../data/demo-board'
import type { StoryExportOptions } from '../../../shared/story-export.models'
import { toExportOptionsDto } from '../../../shared/story-export.mapper'

export interface StoryEventNodeData {
  event: StoryEvent
  chainName: string
  chainColor: string
}

const chainColors = ['#fbbf24', '#38bdf8', '#a78bfa', '#34d399', '#fb7185']

export const useStoryBoardStore = defineStore('story-board', () => {
  const activeProject = ref<StoryProject | null>(null)
  const chains = ref<StoryChain[]>([])
  const events = ref<StoryEvent[]>([])
  const connectors = ref<StoryConnector[]>([])
  const selectedChainId = ref<string | null>(null)
  const selectedEventId = ref<string | null>(null)
  const selectedConnectorId = ref<string | null>(null)
  const isLoading = ref(false)
  const isSaving = ref(false)
  const isExporting = ref(false)
  const isDirty = ref(false)
  const error = ref<string | null>(null)
  const warningMessage = ref<string | null>(null)
  const lastSavedAt = ref<string | null>(null)

  const board = computed<StoryBoard | null>(() => activeProject.value ? ({
    project: activeProject.value,
    chains: chains.value,
    events: events.value,
    connectors: connectors.value
  }) : null)
  const orderedChainsWithEvents = computed(() => board.value ? orderStoryChains(board.value) : [])
  const generatedStoryPreview = computed(() => board.value ? buildStoryPreview(board.value) : [])
  const chainWarnings = computed<Record<string, StoryChainWarning[]>>(() =>
    Object.fromEntries(orderedChainsWithEvents.value.map((item) => [item.chain.id, item.warnings]))
  )
  const boardWarnings = computed<StoryChainWarning[]>(() =>
    orderedChainsWithEvents.value.flatMap((item) => item.warnings)
  )
  const boardHasWarnings = computed<boolean>(() => boardWarnings.value.length > 0)
  const selectedChain = computed<StoryChain | null>(() =>
    chains.value.find((chain) => chain.id === selectedChainId.value) ?? null
  )
  const selectedEvent = computed<StoryEvent | null>(() =>
    events.value.find((event) => event.id === selectedEventId.value) ?? null
  )
  const vueFlowNodes = computed<Node<StoryEventNodeData>[]>(() => events.value.map((event) => {
    const chain = chains.value.find((item) => item.id === event.chainId)
    const dimensions = getEventDimensions(event)
    return {
      id: event.id,
      type: 'storyEvent',
      position: { ...event.position },
      width: dimensions.width,
      height: dimensions.height,
      sourcePosition: Position.Right,
      targetPosition: Position.Left,
      selected: event.id === selectedEventId.value,
      data: {
        event,
        chainName: chain?.name ?? 'Unknown chain',
        chainColor: chain?.color ?? '#fbbf24'
      }
    }
  }))
  const vueFlowEdges = computed<Edge[]>(() => connectors.value.map((connector) => ({
    id: connector.id,
    source: connector.sourceEventId,
    target: connector.targetEventId,
    markerEnd: MarkerType.ArrowClosed,
    animated: connector.id === selectedConnectorId.value,
    class: connector.id === selectedConnectorId.value ? 'selected-story-edge' : 'story-edge'
  })))

  async function loadBoard(projectId: string, seedDemoData = false): Promise<void> {
    isLoading.value = true
    error.value = null
    try {
      const loadedBoard = await window.storyApi.loadProjectBoard(projectId)
      const initialBoard = seedDemoData && loadedBoard.chains.length === 0
        ? createDemoStoryBoard(loadedBoard.project)
        : loadedBoard
      setBoard(initialBoard)
      if (seedDemoData && loadedBoard.chains.length === 0) {
        await saveBoard()
      }
    } catch (loadError: unknown) {
      error.value = toErrorMessage(loadError, 'Unable to load the story board')
    } finally {
      isLoading.value = false
    }
  }

  async function saveBoard(): Promise<boolean> {
    if (!activeProject.value) {
      error.value = 'No project is open.'
      return false
    }
    isSaving.value = true
    error.value = null
    try {
      await window.storyApi.saveProjectBoard(createBoardSnapshot())
      lastSavedAt.value = new Date().toISOString()
      isDirty.value = false
      return true
    } catch (saveError: unknown) {
      error.value = toErrorMessage(saveError, 'Unable to save the story board')
      return false
    } finally {
      isSaving.value = false
    }
  }

  async function exportStory(options: StoryExportOptions): Promise<boolean> {
    if (isExporting.value || isLoading.value || !activeProject.value) {
      return false
    }
    isExporting.value = true
    error.value = null
    try {
      return await window.storyApi.exportStory(createBoardSnapshot(), toExportOptionsDto(options))
    } catch (exportError: unknown) {
      error.value = toErrorMessage(exportError, 'Unable to export the story')
      return false
    } finally {
      isExporting.value = false
    }
  }

  function createChain(name: string): StoryChain | null {
    const trimmedName = name.trim()
    if (!trimmedName || !activeProject.value) {
      warningMessage.value = 'A chain name is required.'
      return null
    }
    const timestamp = new Date().toISOString()
    const nextOrder = chains.value.reduce(
      (highestOrder, chain) => Math.max(highestOrder, chain.order),
      -1
    ) + 1
    const storyChain: StoryChain = {
      id: crypto.randomUUID(),
      projectId: activeProject.value.id,
      name: trimmedName,
      color: chainColors[chains.value.length % chainColors.length],
      order: nextOrder,
      createdAt: timestamp,
      updatedAt: timestamp
    }
    chains.value.push(storyChain)
    markDirty()
    selectChain(storyChain.id)
    return storyChain
  }

  function moveChain(chainId: string, targetChainId: string): void {
    if (chainId === targetChainId) {
      return
    }

    const orderedChains = sortStoryChains(chains.value)
    const sourceIndex = orderedChains.findIndex((chain) => chain.id === chainId)
    const targetIndex = orderedChains.findIndex((chain) => chain.id === targetChainId)
    if (sourceIndex < 0 || targetIndex < 0) {
      return
    }

    const [movedChain] = orderedChains.splice(sourceIndex, 1)
    if (!movedChain) {
      return
    }
    orderedChains.splice(targetIndex, 0, movedChain)

    const timestamp = new Date().toISOString()
    chains.value = orderedChains.map((chain, index) => ({
      ...chain,
      order: index,
      updatedAt: timestamp
    }))
    markDirty()
  }

  function renameChain(chainId: string, name: string): void {
    const chain = chains.value.find((item) => item.id === chainId)
    const trimmedName = name.trim()
    if (!chain || !trimmedName) {
      warningMessage.value = 'A chain name is required.'
      return
    }
    chain.name = trimmedName
    chain.updatedAt = new Date().toISOString()
    markDirty()
  }

  function deleteChain(chainId: string): void {
    if (!chains.value.some((chain) => chain.id === chainId)) {
      return
    }

    const timestamp = new Date().toISOString()
    const deletedEventIds = new Set(
      events.value.filter((event) => event.chainId === chainId).map((event) => event.id)
    )
    chains.value = chains.value.filter((chain) => chain.id !== chainId)
    chains.value.forEach((chain, index) => {
      chain.order = index
      chain.updatedAt = timestamp
    })
    events.value = events.value.filter((event) => event.chainId !== chainId)
    connectors.value = connectors.value.filter((connector) =>
      connector.chainId !== chainId &&
      !deletedEventIds.has(connector.sourceEventId) &&
      !deletedEventIds.has(connector.targetEventId)
    )

    if (selectedChainId.value === chainId) {
      selectedChainId.value = chains.value[0]?.id ?? null
    }
    if (selectedEventId.value && deletedEventIds.has(selectedEventId.value)) {
      selectedEventId.value = null
    }
    if (selectedConnectorId.value && !connectors.value.some((connector) => connector.id === selectedConnectorId.value)) {
      selectedConnectorId.value = null
    }
    markDirty()
  }

  function selectChain(chainId: string): void {
    if (chains.value.some((chain) => chain.id === chainId)) {
      selectedChainId.value = chainId
    }
  }

  function createEvent(chainId = selectedChainId.value ?? '', initialPosition?: StoryPosition): StoryEvent | null {
    if (!chains.value.some((chain) => chain.id === chainId)) {
      warningMessage.value = 'Select a chain before creating an event.'
      return null
    }
    const chainEventCount = events.value.filter((event) => event.chainId === chainId).length
    const timestamp = new Date().toISOString()
    const event: StoryEvent = {
      id: crypto.randomUUID(),
      chainId,
      title: 'New event',
      text: 'Describe what happens in this event.',
      position: initialPosition ?? { x: 100 + chainEventCount * 40, y: 100 + chainEventCount * 40 },
      dimensions: { ...DEFAULT_STORY_EVENT_DIMENSIONS },
      createdAt: timestamp,
      updatedAt: timestamp
    }
    events.value.push(event)
    appendMissingSequentialConnectors(chainId, timestamp)
    markDirty()
    selectEvent(event.id)
    return event
  }

  function updateEventTitle(eventId: string, title: string): void {
    updateEvent(eventId, (event) => { event.title = title })
  }

  function updateEventText(eventId: string, text: string): void {
    updateEventContent(eventId, text, [])
  }

  function updateEventContent(eventId: string, text: string, notes: StoryNote[]): void {
    updateEvent(eventId, (event) => {
      event.text = text
      event.notes = notes.map((note) => ({ ...note }))
    })
  }

  function updateEventPosition(eventId: string, position: StoryPosition): void {
    updateEvent(eventId, (event) => { event.position = { ...position } })
  }

  function updateEventDimensions(eventId: string, dimensions: StoryDimensions): void {
    updateEvent(eventId, (event) => { event.dimensions = normalizeEventDimensions(dimensions) })
  }

  function selectEvent(eventId: string): void {
    const event = events.value.find((item) => item.id === eventId)
    if (event) {
      selectedEventId.value = eventId
      selectedChainId.value = event.chainId
      selectedConnectorId.value = null
    }
  }

  function selectConnector(connectorId: string): void {
    if (connectors.value.some((connector) => connector.id === connectorId)) {
      selectedConnectorId.value = connectorId
      selectedEventId.value = null
    }
  }

  function deleteEvent(eventId: string): void {
    events.value = events.value.filter((event) => event.id !== eventId)
    connectors.value = connectors.value.filter((connector) =>
      connector.sourceEventId !== eventId && connector.targetEventId !== eventId
    )
    if (selectedEventId.value === eventId) {
      selectedEventId.value = null
    }
    markDirty()
  }

  function moveEventToChain(eventId: string, chainId: string): void {
    if (!chains.value.some((chain) => chain.id === chainId)) {
      warningMessage.value = 'The target chain does not exist.'
      return
    }
    connectors.value = connectors.value.filter((connector) =>
      connector.sourceEventId !== eventId && connector.targetEventId !== eventId
    )
    updateEvent(eventId, (event) => { event.chainId = chainId })
    selectedChainId.value = chainId
    warningMessage.value = 'The event was moved. Its connectors were removed to keep chains valid.'
  }

  function createConnector(sourceEventId: string, targetEventId: string): ConnectorValidationResult {
    const validation = board.value
      ? validateConnectorCandidate(board.value, sourceEventId, targetEventId)
      : {
          valid: false,
          warnings: [{
            type: 'missing-event-reference' as const,
            message: 'Open a project before creating connectors.'
          }]
        }
    if (!validation.valid) {
      warningMessage.value = validation.warnings[0]?.message ?? 'This connector is invalid.'
      return validation
    }
    const source = events.value.find((event) => event.id === sourceEventId)
    if (!source) {
      return validation
    }
    const timestamp = new Date().toISOString()
    connectors.value.push({
      id: crypto.randomUUID(),
      chainId: source.chainId,
      sourceEventId,
      targetEventId,
      createdAt: timestamp,
      updatedAt: timestamp
    })
    markDirty()
    warningMessage.value = null
    return validation
  }

  function deleteConnector(connectorId: string): void {
    const connectorExists = connectors.value.some((connector) => connector.id === connectorId)
    connectors.value = connectors.value.filter((connector) => connector.id !== connectorId)
    if (selectedConnectorId.value === connectorId) {
      selectedConnectorId.value = null
    }
    if (connectorExists) {
      markDirty()
    }
  }

  function validateBoard(): StoryChainWarning[] {
    warningMessage.value = boardWarnings.value[0]?.message ?? null
    return boardWarnings.value
  }

  function clearWarning(): void {
    warningMessage.value = null
  }

  function setBoard(storyBoard: StoryBoard): void {
    activeProject.value = storyBoard.project
    chains.value = storyBoard.chains
    events.value = storyBoard.events
    connectors.value = storyBoard.connectors
    const normalizedConnectors = appendMissingSequentialConnectorsForChains()
    selectedChainId.value = storyBoard.chains[0]?.id ?? null
    selectedEventId.value = null
    selectedConnectorId.value = null
    isDirty.value = normalizedConnectors
  }

  function resetBoardState(): void {
    activeProject.value = null
    chains.value = []
    events.value = []
    connectors.value = []
    selectedChainId.value = null
    selectedEventId.value = null
    selectedConnectorId.value = null
    warningMessage.value = null
    error.value = null
    lastSavedAt.value = null
    isDirty.value = false
  }

  function updateActiveProject(project: StoryProject): void {
    if (activeProject.value?.id === project.id) {
      activeProject.value = project
    }
  }

  function createBoardSnapshot(): StoryBoard {
    const project = activeProject.value
    if (!project) {
      throw new Error('No project is open')
    }
    return {
      project: { ...project },
      chains: chains.value.map((chain) => ({ ...chain })),
      events: events.value.map((event) => ({
        ...event,
        notes: event.notes?.map((note) => ({ ...note })),
        position: { ...event.position },
        dimensions: getEventDimensions(event)
      })),
      connectors: connectors.value.map((connector) => ({ ...connector }))
    }
  }

  function updateEvent(eventId: string, update: (event: StoryEvent) => void): void {
    const event = events.value.find((item) => item.id === eventId)
    if (!event) {
      return
    }
    update(event)
    event.updatedAt = new Date().toISOString()
    markDirty()
  }

  function markDirty(): void {
    isDirty.value = true
  }

  function appendMissingSequentialConnectorsForChains(): boolean {
    const timestamp = new Date().toISOString()
    return chains.value
      .map((chain) => appendMissingSequentialConnectors(chain.id, timestamp))
      .some((changed) => changed)
  }

  function appendMissingSequentialConnectors(chainId: string, timestamp: string): boolean {
    const orderedEvents = sortEventsByCreation(events.value.filter((event) => event.chainId === chainId))
    if (orderedEvents.length < 2) {
      return false
    }
    let changed = false

    const outgoingEventIds = new Set(
      connectors.value
        .filter((connector) => connector.chainId === chainId)
        .map((connector) => connector.sourceEventId)
    )
    const incomingEventIds = new Set(
      connectors.value
        .filter((connector) => connector.chainId === chainId)
        .map((connector) => connector.targetEventId)
    )

    for (let index = 0; index < orderedEvents.length - 1; index += 1) {
      const source = orderedEvents[index]
      const target = orderedEvents[index + 1]
      if (!source || !target || outgoingEventIds.has(source.id) || incomingEventIds.has(target.id)) {
        continue
      }

      connectors.value.push({
        id: crypto.randomUUID(),
        chainId,
        sourceEventId: source.id,
        targetEventId: target.id,
        createdAt: timestamp,
        updatedAt: timestamp
      })
      outgoingEventIds.add(source.id)
      incomingEventIds.add(target.id)
      changed = true
    }

    return changed
  }

  return {
    activeProject,
    chains,
    events,
    connectors,
    selectedChainId,
    selectedEventId,
    selectedConnectorId,
    isLoading,
    isSaving,
    isExporting,
    exportStory,
    createBoardSnapshot,
    isDirty,
    error,
    warningMessage,
    lastSavedAt,
    orderedChainsWithEvents,
    generatedStoryPreview,
    chainWarnings,
    boardWarnings,
    boardHasWarnings,
    selectedChain,
    selectedEvent,
    vueFlowNodes,
    vueFlowEdges,
    loadBoard,
    saveBoard,
    resetBoardState,
    updateActiveProject,
    createChain,
    moveChain,
    renameChain,
    deleteChain,
    selectChain,
    createEvent,
    updateEventTitle,
    updateEventText,
    updateEventContent,
    updateEventPosition,
    updateEventDimensions,
    selectEvent,
    selectConnector,
    deleteEvent,
    moveEventToChain,
    createConnector,
    deleteConnector,
    validateBoard,
    clearWarning
  }
})

function toErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback
}

function sortEventsByCreation(events: StoryEvent[]): StoryEvent[] {
  return events
    .map((event, index) => ({ event, index }))
    .sort((left, right) =>
      left.event.createdAt.localeCompare(right.event.createdAt) || left.index - right.index
    )
    .map((item) => item.event)
}

function getEventDimensions(event: StoryEvent): StoryDimensions {
  return normalizeEventDimensions(event.dimensions ?? DEFAULT_STORY_EVENT_DIMENSIONS)
}

function normalizeEventDimensions(dimensions: StoryDimensions): StoryDimensions {
  return {
    width: Math.max(MIN_STORY_EVENT_DIMENSIONS.width, Math.round(dimensions.width)),
    height: Math.max(MIN_STORY_EVENT_DIMENSIONS.height, Math.round(dimensions.height))
  }
}
