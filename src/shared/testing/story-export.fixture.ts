import type { StoryBoard } from '../story.schemas'

export function createExportTestBoard(): StoryBoard {
  const timestamps = { createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z' }
  return {
    project: { id: 'project', name: 'A porta fechada', ...timestamps },
    chains: [
      { id: 'last', projectId: 'project', name: 'Segundo capítulo', order: 1, ...timestamps },
      { id: 'first', projectId: 'project', name: 'Primeiro capítulo', order: 0, ...timestamps }
    ],
    events: [
      { id: 'second', chainId: 'first', title: 'The clue', text: 'Second paragraph.', position: { x: 0, y: 0 }, ...timestamps },
      { id: 'first', chainId: 'first', title: 'The arrival', text: '  João 😀 arrived.\r\nAnother line.\n\nFinal paragraph.  ', position: { x: 500, y: 0 }, ...timestamps,
        notes: [{ id: 'note', from: 2, to: 6, text: 'Inspector & friend', ...timestamps }] },
      { id: 'empty', chainId: 'last', title: 'Empty description', text: '', position: { x: 0, y: 0 }, ...timestamps }
    ],
    connectors: [{ id: 'connector', chainId: 'first', sourceEventId: 'first', targetEventId: 'second', ...timestamps }]
  }
}
