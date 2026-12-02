import { randomUUID } from 'node:crypto'
import type Database from 'better-sqlite3'
import { mapNotesByEvent, type StoryNoteRow } from './story-note.mapper'
import {
  DEFAULT_STORY_EVENT_DIMENSIONS,
  projectIdSchema,
  projectNameSchema,
  storyBoardSchema,
  storyProjectSchema,
  storyProjectListSchema,
  type StoryBoard,
  type StoryChain,
  type StoryConnector,
  type StoryEvent,
  type StoryProject
} from '../../shared/story.schemas'

interface StoryProjectRow {
  id: string
  name: string
  created_at: string
  updated_at: string
}

interface StoryChainRow {
  id: string
  project_id: string
  name: string
  color: string | null
  chain_order: number
  created_at: string
  updated_at: string
}

interface StoryEventRow {
  id: string
  chain_id: string
  title: string
  text: string
  position_x: number
  position_y: number
  card_width: number | null
  card_height: number | null
  created_at: string
  updated_at: string
}

interface StoryConnectorRow {
  id: string
  chain_id: string
  source_event_id: string
  target_event_id: string
  created_at: string
  updated_at: string
}

interface TableColumnRow {
  name: string
  notnull: number
}

interface CountRow {
  count: number
}

interface SettingRow {
  value: string
}

export class StoryBoardRepository {
  public constructor(private readonly database: Database.Database) {
    this.initializeSchema()
  }

  public listProjects(): StoryProject[] {
    const rows = this.database
      .prepare('SELECT * FROM story_projects ORDER BY created_at, name')
      .all() as StoryProjectRow[]
    return storyProjectListSchema.parse(rows.map((row) => this.mapProject(row)))
  }

  public createProject(name: string): StoryProject {
    const timestamp = new Date().toISOString()
    const project = storyProjectSchema.parse({
      id: randomUUID(),
      name: projectNameSchema.parse(name),
      createdAt: timestamp,
      updatedAt: timestamp
    })
    this.database.prepare(`
      INSERT INTO story_projects (id, name, created_at, updated_at)
      VALUES (@id, @name, @createdAt, @updatedAt)
    `).run(project)
    return project
  }

  public renameProject(projectId: string, name: string): StoryProject {
    const id = projectIdSchema.parse(projectId)
    const project = this.getProject(id)
    const updatedProject = storyProjectSchema.parse({
      ...project,
      name: projectNameSchema.parse(name),
      updatedAt: new Date().toISOString()
    })
    this.database.prepare(`
      UPDATE story_projects SET name = @name, updated_at = @updatedAt WHERE id = @id
    `).run(updatedProject)
    return updatedProject
  }

  public deleteProject(projectId: string): void {
    const id = projectIdSchema.parse(projectId)
    const deleteTransaction = this.database.transaction((): void => {
      const result = this.database.prepare('DELETE FROM story_projects WHERE id = ?').run(id)
      if (result.changes === 0) {
        throw new Error('Project not found')
      }
      this.database.prepare(`
        DELETE FROM app_settings WHERE key = 'last_opened_project_id' AND value = ?
      `).run(id)
    })
    deleteTransaction()
  }

  public loadProjectBoard(projectId: string): StoryBoard {
    const id = projectIdSchema.parse(projectId)
    const project = this.getProject(id)
    const chainRows = this.database.prepare(`
      SELECT * FROM story_chains WHERE project_id = ? ORDER BY chain_order, name
    `).all(id) as StoryChainRow[]
    const eventRows = this.database.prepare(`
      SELECT event.*
      FROM story_events event
      INNER JOIN story_chains chain ON chain.id = event.chain_id
      WHERE chain.project_id = ?
      ORDER BY event.created_at, event.id
    `).all(id) as StoryEventRow[]
    const connectorRows = this.database.prepare(`
      SELECT connector.*
      FROM story_connectors connector
      INNER JOIN story_chains chain ON chain.id = connector.chain_id
      WHERE chain.project_id = ?
      ORDER BY connector.created_at, connector.id
    `).all(id) as StoryConnectorRow[]

    const noteRows = this.database.prepare(`
      SELECT note.* FROM story_event_notes note
      INNER JOIN story_events event ON event.id = note.event_id
      INNER JOIN story_chains chain ON chain.id = event.chain_id
      WHERE chain.project_id = ? ORDER BY note.range_from
    `).all(id) as StoryNoteRow[]
    const notesByEvent = mapNotesByEvent(noteRows)

    return storyBoardSchema.parse({
      project,
      chains: chainRows.map((row) => this.mapChain(row)),
      events: eventRows.map((row) => ({ ...this.mapEvent(row), notes: notesByEvent.get(row.id) ?? [] })),
      connectors: connectorRows.map((row) => this.mapConnector(row))
    })
  }

  public importProjectBoard(board: StoryBoard, overwrite = false): StoryProject {
    const validated = storyBoardSchema.parse(board)
    return this.database.transaction((): StoryProject => {
      const exists = this.listProjects().some((project) => project.id === validated.project.id)
      if (exists && !overwrite) throw new Error('Overwrite confirmation is required.')
      if (exists) this.deleteProject(validated.project.id)
      this.database.prepare(`
        INSERT INTO story_projects (id, name, created_at, updated_at)
        VALUES (@id, @name, @createdAt, @updatedAt)
      `).run(validated.project)
      this.saveProjectBoard(this.resolveImportIdCollisions(validated))
      return validated.project
    })()
  }

  public saveProjectBoard(board: StoryBoard): void {
    const validatedBoard = storyBoardSchema.parse(board)
    this.getProject(validatedBoard.project.id)
    const saveTransaction = this.database.transaction((data: StoryBoard): void => {
      const projectId = data.project.id
      this.database.prepare(`
        DELETE FROM story_connectors
        WHERE chain_id IN (SELECT id FROM story_chains WHERE project_id = ?)
      `).run(projectId)
      this.database.prepare(`
        DELETE FROM story_events
        WHERE chain_id IN (SELECT id FROM story_chains WHERE project_id = ?)
      `).run(projectId)
      this.database.prepare('DELETE FROM story_chains WHERE project_id = ?').run(projectId)
      this.database.prepare(`
        UPDATE story_projects SET name = @name, updated_at = @updatedAt WHERE id = @id
      `).run(data.project)

      const insertChain = this.database.prepare(`
        INSERT INTO story_chains (id, project_id, name, color, chain_order, created_at, updated_at)
        VALUES (@id, @projectId, @name, @color, @order, @createdAt, @updatedAt)
      `)
      const insertEvent = this.database.prepare(`
        INSERT INTO story_events (
          id, chain_id, title, text, position_x, position_y, card_width, card_height, created_at, updated_at
        ) VALUES (
          @id, @chainId, @title, @text, @positionX, @positionY, @cardWidth, @cardHeight, @createdAt, @updatedAt
        )
      `)
      const insertConnector = this.database.prepare(`
        INSERT INTO story_connectors (
          id, chain_id, source_event_id, target_event_id, created_at, updated_at
        ) VALUES (
          @id, @chainId, @sourceEventId, @targetEventId, @createdAt, @updatedAt
        )
      `)
      const insertNote = this.database.prepare(`
        INSERT INTO story_event_notes (id, event_id, range_from, range_to, text, created_at, updated_at)
        VALUES (@id, @eventId, @from, @to, @text, @createdAt, @updatedAt)
      `)

      for (const chain of data.chains) {
        insertChain.run({ ...chain, color: chain.color ?? null })
      }
      for (const event of data.events) {
        const dimensions = event.dimensions ?? DEFAULT_STORY_EVENT_DIMENSIONS
        insertEvent.run({
          ...event,
          positionX: event.position.x,
          positionY: event.position.y,
          cardWidth: dimensions.width,
          cardHeight: dimensions.height
        })
        for (const note of event.notes ?? []) {
          insertNote.run({ ...note, eventId: event.id })
        }
      }
      for (const connector of data.connectors) {
        insertConnector.run(connector)
      }
    })
    saveTransaction(validatedBoard)
  }

  private resolveImportIdCollisions(board: StoryBoard): StoryBoard {
    const chainIds = this.createImportIdMap('story_chains', board.chains)
    const eventIds = this.createImportIdMap('story_events', board.events)
    const connectorIds = this.createImportIdMap('story_connectors', board.connectors)
    return {
      ...board,
      chains: board.chains.map((chain) => ({ ...chain, id: chainIds.get(chain.id) ?? chain.id })),
      events: board.events.map((event) => ({
        ...event,
        id: eventIds.get(event.id) ?? event.id,
        chainId: chainIds.get(event.chainId) ?? event.chainId
      })),
      connectors: board.connectors.map((connector) => ({
        ...connector,
        id: connectorIds.get(connector.id) ?? connector.id,
        chainId: chainIds.get(connector.chainId) ?? connector.chainId,
        sourceEventId: eventIds.get(connector.sourceEventId) ?? connector.sourceEventId,
        targetEventId: eventIds.get(connector.targetEventId) ?? connector.targetEventId
      }))
    }
  }

  private createImportIdMap(
    table: 'story_chains' | 'story_events' | 'story_connectors',
    items: readonly { id: string }[]
  ): Map<string, string> {
    const findExisting = this.database.prepare(`SELECT id FROM ${table} WHERE id = ?`)
    const reservedIds = new Set(items.map((item) => item.id))
    const replacements = new Map<string, string>()
    for (const { id } of items) {
      if (!findExisting.get(id) || replacements.has(id)) continue
      let replacement = randomUUID()
      while (reservedIds.has(replacement) || findExisting.get(replacement)) {
        replacement = randomUUID()
      }
      reservedIds.add(replacement)
      replacements.set(id, replacement)
    }
    return replacements
  }

  public getLastOpenedProjectId(): string | null {
    const row = this.database.prepare(`
      SELECT value FROM app_settings WHERE key = 'last_opened_project_id'
    `).get() as SettingRow | undefined
    return row?.value ?? null
  }

  public setLastOpenedProjectId(projectId: string): void {
    const id = projectIdSchema.parse(projectId)
    this.getProject(id)
    this.database.prepare(`
      INSERT INTO app_settings (key, value) VALUES ('last_opened_project_id', ?)
      ON CONFLICT(key) DO UPDATE SET value = excluded.value
    `).run(id)
  }

  private initializeSchema(): void {
    this.database.exec(`
      CREATE TABLE IF NOT EXISTS story_projects (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS app_settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );
    `)

    if (!this.tableExists('story_chains')) {
      this.createProjectAwareTables()
    } else if (!this.columnExists('story_chains', 'project_id')) {
      this.migrateLegacyChains()
    }

    this.createDependentTablesAndIndexes()
    this.assignOrphanedChains()
    this.enforceProjectIdNotNull()
    this.database.exec(`
      CREATE TABLE IF NOT EXISTS story_event_notes (
        id TEXT NOT NULL,
        event_id TEXT NOT NULL REFERENCES story_events(id) ON DELETE CASCADE,
        range_from INTEGER NOT NULL CHECK (range_from >= 0),
        range_to INTEGER NOT NULL CHECK (range_to > range_from),
        text TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        PRIMARY KEY (event_id, id)
      );
    `)
  }

  private createProjectAwareTables(): void {
    this.database.exec(`
      CREATE TABLE story_chains (
        id TEXT PRIMARY KEY,
        project_id TEXT NOT NULL,
        name TEXT NOT NULL,
        color TEXT,
        chain_order INTEGER NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        FOREIGN KEY (project_id) REFERENCES story_projects(id) ON DELETE CASCADE
      );
    `)
  }

  private createDependentTablesAndIndexes(): void {
    this.database.exec(`
      CREATE TABLE IF NOT EXISTS story_events (
        id TEXT PRIMARY KEY,
        chain_id TEXT NOT NULL,
        title TEXT NOT NULL,
        text TEXT NOT NULL,
        position_x REAL NOT NULL,
        position_y REAL NOT NULL,
        card_width REAL NOT NULL DEFAULT 240,
        card_height REAL NOT NULL DEFAULT 180,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        FOREIGN KEY (chain_id) REFERENCES story_chains(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS story_connectors (
        id TEXT PRIMARY KEY,
        chain_id TEXT NOT NULL,
        source_event_id TEXT NOT NULL,
        target_event_id TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        FOREIGN KEY (chain_id) REFERENCES story_chains(id) ON DELETE CASCADE,
        FOREIGN KEY (source_event_id) REFERENCES story_events(id) ON DELETE CASCADE,
        FOREIGN KEY (target_event_id) REFERENCES story_events(id) ON DELETE CASCADE
      );

      CREATE UNIQUE INDEX IF NOT EXISTS idx_story_connectors_unique_source
      ON story_connectors(chain_id, source_event_id);

      CREATE UNIQUE INDEX IF NOT EXISTS idx_story_connectors_unique_target
      ON story_connectors(chain_id, target_event_id);
    `)
    this.ensureEventDimensionColumns()
  }

  private migrateLegacyChains(): void {
    this.database.exec(`
      ALTER TABLE story_chains
      ADD COLUMN project_id TEXT REFERENCES story_projects(id) ON DELETE CASCADE;
    `)
  }

  private assignOrphanedChains(): void {
    const orphaned = this.database.prepare(`
      SELECT COUNT(*) AS count
      FROM story_chains chain
      LEFT JOIN story_projects project ON project.id = chain.project_id
      WHERE chain.project_id IS NULL OR chain.project_id = '' OR project.id IS NULL
    `).get() as CountRow
    if (orphaned.count === 0) {
      return
    }

    const existingProject = this.listProjects()[0]
    const project = existingProject ?? this.createProject('Untitled Project')
    this.database.prepare(`
      UPDATE story_chains
      SET project_id = ?
      WHERE project_id IS NULL OR project_id = ''
         OR project_id NOT IN (SELECT id FROM story_projects)
    `).run(project.id)
  }

  private enforceProjectIdNotNull(): void {
    const projectIdColumn = this.getTableColumns('story_chains')
      .find((column) => column.name === 'project_id')
    if (projectIdColumn?.notnull === 1) {
      return
    }

    this.database.pragma('foreign_keys = OFF')
    try {
      const rebuildTransaction = this.database.transaction((): void => {
        this.database.exec(`
          CREATE TABLE story_chains_migrated (
            id TEXT PRIMARY KEY,
            project_id TEXT NOT NULL,
            name TEXT NOT NULL,
            color TEXT,
            chain_order INTEGER NOT NULL,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL,
            FOREIGN KEY (project_id) REFERENCES story_projects(id) ON DELETE CASCADE
          );

          INSERT INTO story_chains_migrated (
            id, project_id, name, color, chain_order, created_at, updated_at
          )
          SELECT id, project_id, name, color, chain_order, created_at, updated_at
          FROM story_chains;

          DROP TABLE story_chains;
          ALTER TABLE story_chains_migrated RENAME TO story_chains;
        `)
        const violations = this.database.pragma('foreign_key_check') as unknown[]
        if (violations.length > 0) {
          throw new Error('Project migration produced foreign-key violations')
        }
      })
      rebuildTransaction()
    } finally {
      this.database.pragma('foreign_keys = ON')
    }
  }

  private ensureEventDimensionColumns(): void {
    if (!this.columnExists('story_events', 'card_width')) {
      this.database.exec('ALTER TABLE story_events ADD COLUMN card_width REAL NOT NULL DEFAULT 240;')
    }
    if (!this.columnExists('story_events', 'card_height')) {
      this.database.exec('ALTER TABLE story_events ADD COLUMN card_height REAL NOT NULL DEFAULT 180;')
    }
  }

  private tableExists(tableName: string): boolean {
    const row = this.database.prepare(`
      SELECT COUNT(*) AS count FROM sqlite_master WHERE type = 'table' AND name = ?
    `).get(tableName) as CountRow
    return row.count > 0
  }

  private columnExists(tableName: string, columnName: string): boolean {
    return this.getTableColumns(tableName).some((row) => row.name === columnName)
  }

  private getTableColumns(tableName: string): TableColumnRow[] {
    return this.database.prepare(`PRAGMA table_info(${tableName})`).all() as TableColumnRow[]
  }

  private getProject(projectId: string): StoryProject {
    const row = this.database.prepare('SELECT * FROM story_projects WHERE id = ?')
      .get(projectId) as StoryProjectRow | undefined
    if (!row) {
      throw new Error('Project not found')
    }
    return storyProjectSchema.parse(this.mapProject(row))
  }

  private mapProject(row: StoryProjectRow): StoryProject {
    return { id: row.id, name: row.name, createdAt: row.created_at, updatedAt: row.updated_at }
  }

  private mapChain(row: StoryChainRow): StoryChain {
    return {
      id: row.id,
      projectId: row.project_id,
      name: row.name,
      ...(row.color ? { color: row.color } : {}),
      order: row.chain_order,
      createdAt: row.created_at,
      updatedAt: row.updated_at
    }
  }

  private mapEvent(row: StoryEventRow): StoryEvent {
    return {
      id: row.id,
      chainId: row.chain_id,
      title: row.title,
      text: row.text,
      position: { x: row.position_x, y: row.position_y },
      dimensions: {
        width: row.card_width ?? DEFAULT_STORY_EVENT_DIMENSIONS.width,
        height: row.card_height ?? DEFAULT_STORY_EVENT_DIMENSIONS.height
      },
      createdAt: row.created_at,
      updatedAt: row.updated_at
    }
  }

  private mapConnector(row: StoryConnectorRow): StoryConnector {
    return {
      id: row.id,
      chainId: row.chain_id,
      sourceEventId: row.source_event_id,
      targetEventId: row.target_event_id,
      createdAt: row.created_at,
      updatedAt: row.updated_at
    }
  }
}
