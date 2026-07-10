import type { StoryBoard, StoryProject } from '../../../shared/story.schemas'

const createdAt = '2026-01-01T00:00:00.000Z'

export function createDemoStoryBoard(project: StoryProject): StoryBoard {
  return {
    project,
    chains: [
      {
        id: 'main-chain',
        projectId: project.id,
        name: 'Main Chain',
        color: '#fbbf24',
        order: 0,
        createdAt,
        updatedAt: createdAt
      },
      {
        id: 'detective-chain',
        projectId: project.id,
        name: 'Detective Chain',
        color: '#38bdf8',
        order: 1,
        createdAt,
        updatedAt: createdAt
      }
    ],
    events: [
      createEvent('opening-event', 'main-chain', 'Opening event', 'The man opens the door.', 80, 80, 1),
      createEvent('clue-event', 'main-chain', 'A clue appears', 'The window in the room breaks.', 360, 190, 2),
      createEvent('choice-event', 'main-chain', 'A choice is made', 'He hears footsteps behind him.', 650, 90, 3),
      createEvent('detective-arrives', 'detective-chain', 'Detective arrives', 'A detective arrives at the street.', 180, 410, 4),
      createEvent('blood-entrance', 'detective-chain', 'Blood near the entrance', 'She notices blood near the entrance.', 520, 430, 5)
    ],
    connectors: [
      createConnector('opening-clue', 'main-chain', 'opening-event', 'clue-event', 1),
      createConnector('clue-choice', 'main-chain', 'clue-event', 'choice-event', 2),
      createConnector('detective-blood', 'detective-chain', 'detective-arrives', 'blood-entrance', 3)
    ]
  }
}

function createEvent(
  id: string,
  chainId: string,
  title: string,
  text: string,
  x: number,
  y: number,
  second: number
): StoryBoard['events'][number] {
  const timestamp = withSecond(second)
  return { id, chainId, title, text, position: { x, y }, createdAt: timestamp, updatedAt: timestamp }
}

function createConnector(
  id: string,
  chainId: string,
  sourceEventId: string,
  targetEventId: string,
  second: number
): StoryBoard['connectors'][number] {
  const timestamp = withSecond(second)
  return { id, chainId, sourceEventId, targetEventId, createdAt: timestamp, updatedAt: timestamp }
}

function withSecond(second: number): string {
  return `2026-01-01T00:00:${String(second).padStart(2, '0')}.000Z`
}
