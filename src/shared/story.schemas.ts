import { z } from 'zod'

export const StoryChainWarningType = {
  missingStartEvent: 'missing-start-event',
  multipleStartEvents: 'multiple-start-events',
  cycleDetected: 'cycle-detected',
  disconnectedEvents: 'disconnected-events',
  branchingNotSupported: 'branching-not-supported',
  mergingNotSupported: 'merging-not-supported',
  crossChainConnector: 'cross-chain-connector',
  missingEventReference: 'missing-event-reference'
} as const

export type StoryChainWarningType =
  (typeof StoryChainWarningType)[keyof typeof StoryChainWarningType]

export const projectIdSchema = z.string().min(1)
export const projectNameSchema = z.string().trim().min(1).max(120)

export const storyProjectSchema = z.object({
  id: projectIdSchema,
  name: projectNameSchema,
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime()
})

export const storyPositionSchema = z.object({
  x: z.number().finite(),
  y: z.number().finite()
})

export const DEFAULT_STORY_EVENT_DIMENSIONS = {
  width: 240,
  height: 180
} as const

export const MIN_STORY_EVENT_DIMENSIONS = {
  width: 220,
  height: 150
} as const

export const storyDimensionsSchema = z.object({
  width: z.number().finite().min(MIN_STORY_EVENT_DIMENSIONS.width),
  height: z.number().finite().min(MIN_STORY_EVENT_DIMENSIONS.height)
})

export const storyChainSchema = z.object({
  id: z.string().min(1),
  projectId: projectIdSchema,
  name: z.string().trim().min(1),
  color: z.string().min(1).optional(),
  order: z.number().int().nonnegative(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime()
})

export const storyNoteSchema = z.object({
  id: z.string().min(1),
  from: z.number().int().nonnegative(),
  to: z.number().int().positive(),
  text: z.string().trim().min(1).max(10000),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime()
})

export type StoryNote = z.infer<typeof storyNoteSchema>

export const storyEventSchema = z.object({
  id: z.string().min(1),
  chainId: z.string().min(1),
  title: z.string(),
  text: z.string(),
  notes: z.array(storyNoteSchema).optional(),
  position: storyPositionSchema,
  dimensions: storyDimensionsSchema.optional(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime()
}).superRefine((event, context) => {
  const ids = new Set<string>()
  let previousEnd = 0
  for (const note of [...(event.notes ?? [])].sort((left, right) => left.from - right.from)) {
    if (ids.has(note.id) || note.from < previousEnd || note.from >= note.to || note.to > event.text.length) {
      context.addIssue({ code: 'custom', path: ['notes'], message: 'Notes must have unique IDs and valid, non-overlapping text ranges.' })
    }
    ids.add(note.id)
    previousEnd = note.to
  }
})

export const storyConnectorSchema = z.object({
  id: z.string().min(1),
  chainId: z.string().min(1),
  sourceEventId: z.string().min(1),
  targetEventId: z.string().min(1),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime()
})

export const storyBoardSchema = z.object({
  project: storyProjectSchema,
  chains: z.array(storyChainSchema),
  events: z.array(storyEventSchema),
  connectors: z.array(storyConnectorSchema)
}).superRefine((board, context) => {
  const chainIds = new Set(board.chains.map((chain) => chain.id))
  const eventsById = new Map(board.events.map((event) => [event.id, event]))

  board.chains.forEach((chain, index) => {
    if (chain.projectId !== board.project.id) {
      context.addIssue({
        code: 'custom',
        path: ['chains', index, 'projectId'],
        message: 'Chain does not belong to the board project.'
      })
    }
  })

  board.events.forEach((event, index) => {
    if (!chainIds.has(event.chainId)) {
      context.addIssue({
        code: 'custom',
        path: ['events', index, 'chainId'],
        message: 'Event references a chain outside the board project.'
      })
    }
  })

  board.connectors.forEach((connector, index) => {
    const source = eventsById.get(connector.sourceEventId)
    const target = eventsById.get(connector.targetEventId)
    if (!chainIds.has(connector.chainId)) {
      context.addIssue({
        code: 'custom',
        path: ['connectors', index, 'chainId'],
        message: 'Connector references a chain outside the board project.'
      })
    }
    if (!source || !target || source.chainId !== connector.chainId || target.chainId !== connector.chainId) {
      context.addIssue({
        code: 'custom',
        path: ['connectors', index],
        message: 'Connector endpoints must exist in the connector chain.'
      })
    }
  })
})

export const storyProjectListSchema = z.array(storyProjectSchema)

export type StoryPosition = z.infer<typeof storyPositionSchema>
export type StoryDimensions = z.infer<typeof storyDimensionsSchema>
export type StoryProject = z.infer<typeof storyProjectSchema>
export type StoryChain = z.infer<typeof storyChainSchema>
export type StoryEvent = z.infer<typeof storyEventSchema>
export type StoryConnector = z.infer<typeof storyConnectorSchema>
export type StoryBoard = z.infer<typeof storyBoardSchema>

export interface StoryChainWarning {
  type: StoryChainWarningType
  message: string
  eventIds?: string[]
  connectorIds?: string[]
}

export interface OrderedStoryChain {
  chain: StoryChain
  events: StoryEvent[]
  warnings: StoryChainWarning[]
}

export interface StoryPreviewSection {
  chain: StoryChain
  paragraphs: string[]
  warnings: StoryChainWarning[]
}

export interface ConnectorValidationResult {
  valid: boolean
  warnings: StoryChainWarning[]
}
