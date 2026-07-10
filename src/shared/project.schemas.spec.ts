import { describe, expect, it } from 'vitest'
import { storyBoardSchema, storyProjectSchema, type StoryBoard } from './story.schemas'

const timestamp = '2026-01-01T00:00:00.000Z'

describe('project schemas', () => {
  it('creates a valid project model', () => {
    const project = storyProjectSchema.parse({
      id: 'project-1',
      name: 'Suspense Novel',
      createdAt: timestamp,
      updatedAt: timestamp
    })

    expect(project.name).toBe('Suspense Novel')
  })

  it('rejects chains that do not belong to the loaded project', () => {
    const board: StoryBoard = {
      project: { id: 'project-1', name: 'Project 1', createdAt: timestamp, updatedAt: timestamp },
      chains: [{
        id: 'chain-1',
        projectId: 'project-2',
        name: 'Wrong project',
        order: 0,
        createdAt: timestamp,
        updatedAt: timestamp
      }],
      events: [],
      connectors: []
    }

    expect(storyBoardSchema.safeParse(board).success).toBe(false)
  })

  it('rejects events and connectors outside the project chain set', () => {
    const result = storyBoardSchema.safeParse({
      project: { id: 'project-1', name: 'Project 1', createdAt: timestamp, updatedAt: timestamp },
      chains: [],
      events: [{
        id: 'event-1',
        chainId: 'missing-chain',
        title: 'Event',
        text: 'Text',
        position: { x: 0, y: 0 },
        createdAt: timestamp,
        updatedAt: timestamp
      }],
      connectors: []
    })

    expect(result.success).toBe(false)
  })
})
