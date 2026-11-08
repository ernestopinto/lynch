# Architecture and data

## Technology stack

Versions below are the reviewed lockfile resolutions, not promises to track the newest available release.

| Layer | Technology |
| --- | --- |
| Desktop runtime | Electron 42.4.1 |
| UI | Vue 3.5.38, TypeScript 6.0.3, Tailwind CSS 4.3.1 |
| Shared renderer state | Pinia 3.0.4 |
| Graph canvas | Vue Flow core, background, and controls |
| Text editing | Tiptap 3 / ProseMirror; core and pm declared at 3.27.1 |
| Local persistence | better-sqlite3 12.11.1 / SQLite |
| Runtime validation | Zod 4.4.3 |
| Word generation | `docx` (declared `^9.7.1`) |
| Build | electron-vite 5.0.0, Vite 7.3.5 |
| Packaging | electron-builder 26.15.3, Windows NSIS |
| Tests | Vitest 4.1.9, Vue Test Utils, jsdom; Node test runner for release scripts |
| Package management | pnpm 11.0.7 with committed lockfile |

## Process boundaries

```text
Vue components / Pinia stores
          |
          | window.storyApi (typed calls and event listeners)
          v
Electron preload / contextBridge
          |
          | IPC channels and validated payloads
          v
Electron main process
    |-- StoryBoardRepository --> better-sqlite3 --> local SQLite
    |-- ProjectTransferService --> native dialogs / .lynch files
    |-- StoryExportService --> document mapper / .docx files
    `-- TextMenuService --> native menus / spelling session / settings
```

The renderer has Node integration disabled and context isolation enabled. Its preload exposes the narrow `StoryApi` contract rather than direct filesystem/database access. The current BrowserWindow explicitly uses `sandbox: false`; context isolation should not be described as a fully sandboxed renderer. Main-process handlers validate project names/IDs, boards, and menu requests with Zod. Some window-specific handlers additionally validate the sender; sender checks are not uniform across all channels.

The current implementation puts board mutation and orchestration in Pinia stores, graph ordering/validation in pure shared helpers, and persistence/native work in main-process classes. It does not have an HTTP API or an additional domain-facade layer. UI-specific layout code also lives in components. Preserve boundaries during upgrades, and extract responsibilities deliberately rather than assuming a layer already exists.

## Source map

| Location | Responsibility |
| --- | --- |
| [src/main/index.ts](../src/main/index.ts) | App lifecycle, window, IPC registration, service wiring, close guard |
| [src/main/database](../src/main/database/) | SQLite connection/health, schema initialization, migrations, transactional repository |
| [src/main/export](../src/main/export/) | Native import/export dialogs, file IO, document mapping |
| [src/main/spelling](../src/main/spelling/) | Native spelling/annotation menu and language settings |
| [src/preload/index.ts](../src/preload/index.ts) | Context bridge and IPC listener cleanup |
| [src/shared](../src/shared/) | Contracts, Zod schemas, graph rules, portable-file mapping |
| [src/renderer/src/stores](../src/renderer/src/stores/) | App health/info, project operations, board state and mutations |
| [src/renderer/src/components](../src/renderer/src/components/) | Canvas/cards/editor, dialogs, preview, project/chain controls |
| [src/renderer/src/editor](../src/renderer/src/editor/) | Annotation marks, text/range mapping, editor menu integration |
| [src/renderer/src/data/demo-board.ts](../src/renderer/src/data/demo-board.ts) | First-profile sample board |
| [scripts](../scripts/) | Windows release and Electron SQLite test runners |

## Data model

A `StoryBoard` contains one project plus arrays of chains, events, and connectors. Each project and child record carries IDs and timestamps. Chain `order` controls section order. Events store title, plain text, canvas coordinates, optional dimensions, and optional text notes. Connectors store source/target event IDs and chain ID. Notes store text, timestamps, and UTF-16 text offsets (`from` inclusive, `to` exclusive).

| SQLite table | Content |
| --- | --- |
| `story_projects` | Project identity/name/timestamps |
| `story_chains` | Project-owned chains, color, ordering |
| `story_events` | Chain-owned title/text, position, card dimensions |
| `story_connectors` | Chain-owned links between events |
| `story_event_notes` | Event-owned annotation ranges/text; key is `(event_id, id)` |
| `app_settings` | Last opened project ID |
| `app_health` | Initialization marker used by the database foundation |

Foreign keys are enabled with cascading deletes. Unique indexes limit each chain/event to one incoming and one outgoing connector. Cycle detection is application logic, not a database constraint. Board schemas check ownership and endpoint membership; graph warnings are a separate validation layer.

Saving validates the snapshot and transactionally replaces the project's chains/events/connectors/notes. It is a full-board save, not an incremental change log. Failure rolls back the transaction. Import is transactional too; overwriting an existing project requires confirmation. IDs are retained on import, and child IDs shared with other projects can cause a constraint failure/rollback rather than being regenerated.

Schema upgrades run during repository initialization. Existing logic adopts legacy chains into a project, repairs missing project ownership, enforces non-null project IDs, adds card dimensions, and creates notes storage. There is no numbered migration ledger or downgrade command. Back up before changing schema behavior or trying an older binary against newer data.

## Storage, portability, and backups

The database is `join(app.getPath('userData'), 'lynch.sqlite')`. WAL mode can also create `lynch.sqlite-wal` and `lynch.sqlite-shm`. Language preferences are stored beside it in `spelling-languages.json`; additional Electron profile/dictionary data may also live in user data. This is local, unencrypted application data, outside the source checkout.

Portable `.lynch` files are UTF-8 JSON:

```json
{
  "format": "lynch-project",
  "version": 1,
  "board": { "project": {}, "chains": [], "events": [], "connectors": [] }
}
```

This illustrates the envelope only: a real `project` must satisfy the schema. File format version 1 is independent of application version 0.1.1. Import accepts an optional UTF-8 BOM and rejects unsupported format versions/invalid boards. These files are plaintext and contain story content; they are not encrypted archives.

For a portable backup, export each project and verify it in a disposable profile. Export includes current unsaved content but does not save the live database. For a full local backup, close Lynch completely and copy the entire user-data directory. Restore only while closed, retain the previous directory as a recovery copy, and avoid mixing database/WAL files from different snapshots. No automatic backups, cloud sync, or recovery/version-history feature is implemented.
