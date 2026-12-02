import Database from 'better-sqlite3'
import { mkdtempSync, rmdirSync, unlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { StoryBoard } from '../../shared/story.schemas'
import { StoryBoardRepository } from './story-board.repository'
import { parseProjectFile, serializeProjectFile } from '../../shared/project-file.mapper'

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
  it('imports a portable project into another installation with its notes and layout', () => {
    const foreign = new Database(':memory:')
    foreign.pragma('foreign_keys = ON')
    try {
      const destination = new StoryBoardRepository(foreign)
      repository.saveProjectBoard(board)
      const exported = repository.loadProjectBoard(board.project.id)
      destination.importProjectBoard(parseProjectFile(serializeProjectFile(exported)))
      expect(destination.loadProjectBoard(board.project.id)).toEqual(exported)
    } finally {
      foreign.close()
    }
  })

  it('requires overwrite authorization and replaces existing project contents', () => {
    repository.saveProjectBoard(board)
    expect(() => repository.importProjectBoard(board)).toThrow('Overwrite confirmation')
    repository.importProjectBoard({ ...board, events: [] }, true)
    expect(repository.loadProjectBoard(board.project.id).events).toEqual([])
  })

  it('imports a demo-derived project without changing the existing demo or losing references', () => {
    const firstEvent = board.events[0]
    if (!firstEvent) throw new Error('Missing fixture event')
    repository.saveProjectBoard({
      ...board,
      events: [firstEvent, { ...firstEvent, id: 'second-event', createdAt: '2026-01-02T00:00:00.000Z' }],
      connectors: [{
        id: 'connector', chainId: firstEvent.chainId, sourceEventId: firstEvent.id,
        targetEventId: 'second-event', createdAt: firstEvent.createdAt, updatedAt: firstEvent.updatedAt
      }]
    })
    const original = repository.loadProjectBoard(board.project.id)
    const imported = structuredClone(original)
    imported.project = { ...original.project, id: 'foreign-project', name: 'Imported project' }
    imported.chains = imported.chains.map((chain) => ({ ...chain, projectId: imported.project.id }))
    const event = imported.events[0]
    if (!event) throw new Error('Missing fixture event')
    event.notes = board.events[0]?.notes ?? []

    repository.importProjectBoard(parseProjectFile(serializeProjectFile(imported)))
    const loaded = repository.loadProjectBoard(imported.project.id)
    expect(loaded.project).toEqual(imported.project)
    for (const key of ['chains', 'events', 'connectors'] as const) {
      expect(loaded[key]).toHaveLength(imported[key].length)
      expect(loaded[key].every((item) => !original[key].some((existing) => existing.id === item.id))).toBe(true)
    }
    for (const [index, chain] of loaded.chains.entries()) {
      expect(chain).toEqual({ ...imported.chains[index], id: chain.id })
      const sourceChain = imported.chains[index]
      const sourceEvents = imported.events.filter((item) => item.chainId === sourceChain?.id)
      const loadedEvents = loaded.events.filter((item) => item.chainId === chain.id)
      expect(loadedEvents).toHaveLength(sourceEvents.length)
      for (const [eventIndex, loadedEvent] of loadedEvents.entries()) {
        expect(loadedEvent).toEqual({ ...sourceEvents[eventIndex], id: loadedEvent.id, chainId: chain.id })
      }
      const sourceConnectors = imported.connectors.filter((item) => item.chainId === sourceChain?.id)
      const loadedConnectors = loaded.connectors.filter((item) => item.chainId === chain.id)
      expect(loadedConnectors).toHaveLength(sourceConnectors.length)
      for (const [connectorIndex, connector] of loadedConnectors.entries()) {
        const source = sourceConnectors[connectorIndex]
        expect(connector).toEqual({
          ...source, id: connector.id, chainId: chain.id,
          sourceEventId: loadedEvents[sourceEvents.findIndex((item) => item.id === source?.sourceEventId)]?.id,
          targetEventId: loadedEvents[sourceEvents.findIndex((item) => item.id === source?.targetEventId)]?.id
        })
      }
    }
    expect(repository.loadProjectBoard(original.project.id)).toEqual(original)
    expect(database.pragma('foreign_key_check')).toEqual([])
    repository.importProjectBoard(imported, true)
    expect(repository.loadProjectBoard(imported.project.id).events).toHaveLength(imported.events.length)
    expect(repository.loadProjectBoard(original.project.id)).toEqual(original)
  })

  it('rolls back an overwrite and remembered project when imported IDs are duplicated', () => {
    repository.saveProjectBoard(board)
    repository.setLastOpenedProjectId(board.project.id)
    const other = repository.createProject('Other')
    repository.saveProjectBoard({ ...board, project: other, chains: board.chains.map((chain) => ({ ...chain, id: 'occupied', projectId: other.id })), events: [] })
    const invalid = { ...board, chains: [...board.chains, ...board.chains], events: [] }
    expect(() => repository.importProjectBoard(invalid, true)).toThrow()
    expect(repository.loadProjectBoard(board.project.id).events[0]?.notes).toEqual(board.events[0]?.notes)
    expect(repository.getLastOpenedProjectId()).toBe(board.project.id)
    expect(repository.loadProjectBoard(other.id).chains[0]?.id).toBe('occupied')
  })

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
