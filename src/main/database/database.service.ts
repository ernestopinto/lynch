import Database from 'better-sqlite3'
import type { DatabaseHealth } from '../../shared/contracts'

export class DatabaseService {
  private readonly database: Database.Database

  public constructor(databasePath: string) {
    this.database = new Database(databasePath)
    this.database.pragma('foreign_keys = ON')
    this.database.pragma('journal_mode = WAL')
    this.initializeHealthTable()
  }

  public getConnection(): Database.Database {
    return this.database
  }

  public healthCheck(): DatabaseHealth {
    try {
      const result = this.database.prepare('SELECT 1 AS healthy').get() as
        | { healthy: number }
        | undefined

      return result?.healthy === 1
        ? { ok: true, message: 'SQLite: OK' }
        : { ok: false, message: 'SQLite returned an unexpected response' }
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Unknown SQLite error'
      return { ok: false, message }
    }
  }

  public close(): void {
    this.database.close()
  }

  private initializeHealthTable(): void {
    this.database.exec(`
      CREATE TABLE IF NOT EXISTS app_health (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        initialized_at TEXT NOT NULL
      );

      INSERT OR IGNORE INTO app_health (id, initialized_at)
      VALUES (1, CURRENT_TIMESTAMP);
    `)
  }
}
