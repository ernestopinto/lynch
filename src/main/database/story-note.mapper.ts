import type { StoryNote } from '../../shared/story.schemas'

export interface StoryNoteRow {
  id: string
  event_id: string
  range_from: number
  range_to: number
  text: string
  created_at: string
  updated_at: string
}

export function mapNotesByEvent(rows: readonly StoryNoteRow[]): Map<string, StoryNote[]> {
  const notesByEvent = new Map<string, StoryNote[]>()
  for (const row of rows) {
    const notes = notesByEvent.get(row.event_id) ?? []
    notes.push({
      id: row.id, from: row.range_from, to: row.range_to, text: row.text,
      createdAt: row.created_at, updatedAt: row.updated_at
    })
    notesByEvent.set(row.event_id, notes)
  }
  return notesByEvent
}
