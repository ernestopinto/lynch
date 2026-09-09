import Database from 'better-sqlite3'
import { mkdtempSync, rmdirSync, unlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { StoryBoard } from '../../shared/story.schemas'
import { StoryBoardRepository } from './story-board.repository'

let database: Database.Database
let repository: StoryBoardRepository
let board: StoryBoard
let directory: string
let databasePath: string

beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), 'lynch-notes-test-'))
  databasePath = join(directory, 'test.sqlite')
  database = new Database(databasePath)
  database.pragma('foreign_keys = ON')
  repository = new StoryBoardRepository(database)
  const project = repository.createProject('Notes test')
  const timestamp = project.createdAt
  board = {
    project,
    chains: [{ id: 'chain', projectId: project.id, name: 'Chain', order: 0, createdAt: timestamp, updatedAt: timestamp }],
    events: [{
      id: 'event', chainId: 'chain', title: 'Meeting', text: 'Paula Márcio',
      notes: [{ id: 'note', from: 6, to: 12, text: 'Inspector', createdAt: timestamp, updatedAt: timestamp }],
      position: { x: 10, y: 20 }, createdAt: timestamp, updatedAt: timestamp
    }], connectors: []
  }
})

afterEach(() => {
  database.close()
  unlinkSync(databasePath)
  rmdirSync(directory)
})

describe('SQLite event notes', () => {
  it('persists notes and exact ranges after closing and reopening the database', () => {
    repository.saveProjectBoard(board)
    database.close()
    database = new Database(databasePath)
    database.pragma('foreign_keys = ON')
    repository = new StoryBoardRepository(database)
    const loaded = repository.loadProjectBoard(board.project.id)
    expect(loaded.events[0]?.notes).toEqual(board.events[0]?.notes)
    expect(loaded.events[0]?.text).toBe('Paula Márcio')
  })

  it('adds the notes table to an existing database without altering its events', () => {
    const event = board.events[0]
    if (!event) throw new Error('Missing fixture event')
    event.notes = []
    repository.saveProjectBoard(board)
    database.exec('DROP TABLE story_event_notes')
    repository = new StoryBoardRepository(database)
    expect(repository.loadProjectBoard(board.project.id).events[0]).toMatchObject(event)
    expect(database.pragma('foreign_key_check')).toEqual([])
  })

  it('rolls back text and note changes together when saving fails', () => {
    repository.saveProjectBoard(board)
    expect(() => repository.saveProjectBoard({ ...board, chains: [...board.chains, ...board.chains] })).toThrow()
    expect(repository.loadProjectBoard(board.project.id).events[0]?.notes).toEqual(board.events[0]?.notes)
  })

  it('removes annotations when their event or project is deleted', () => {
    repository.saveProjectBoard(board)
    repository.saveProjectBoard({ ...board, events: [] })
    expect(database.prepare('SELECT * FROM story_event_notes').all()).toEqual([])
    repository.saveProjectBoard(board)
    repository.deleteProject(board.project.id)
    expect(database.prepare('SELECT * FROM story_event_notes').all()).toEqual([])
  })

  it('rejects invalid ranges without changing saved notes', () => {
    repository.saveProjectBoard(board)
    const invalid = structuredClone(board)
    const note = invalid.events[0]?.notes?.[0]
    if (!note) throw new Error('Missing fixture note')
    note.to = 100
    expect(() => repository.saveProjectBoard(invalid)).toThrow()
    expect(repository.loadProjectBoard(board.project.id).events[0]?.notes).toEqual(board.events[0]?.notes)
  })
})
