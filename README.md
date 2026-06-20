# Lynch

Lynch is an Electron desktop application for creative writing and visual story planning. This repository currently contains the FASE 1 technical foundation only.

## Requirements

- Node.js 22 or later
- pnpm 11
- Windows build tools when rebuilding native modules from source

## Commands

```powershell
pnpm install
pnpm dev
pnpm typecheck
pnpm test
pnpm build
pnpm package
```

SQLite runs exclusively in Electron's main process. The renderer communicates through the typed, context-isolated preload API.

The post-install script force-rebuilds `better-sqlite3` against Electron's ABI. Do not replace it with a generic Node rebuild.
