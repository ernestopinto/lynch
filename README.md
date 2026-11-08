# Lynch

Lynch is an Electron desktop application for creative writing and visual story planning. It supports local projects, visual event chains, annotated event text, story previews, DOCX export, and portable project files backed by SQLite.

Start with the [documentation index](docs/README.md) for features, setup, architecture, data storage, testing, releases, and the current development baseline.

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

## Windows releases

Commit the reviewed application changes on your current branch, then run:

```powershell
pnpm test:release
pnpm release             # next patch, e.g. 0.1.0 -> 0.1.1
pnpm release minor       # next minor, e.g. 0.1.1 -> 0.2.0
pnpm release major       # next major
pnpm release 1.2.3       # explicit higher stable version
pnpm release --dry-run   # read-only preflight; requires a clean working tree
```

Run only the release command matching your intended version. The workflow requires Windows, installed dependencies, a clean Git working tree, and a configured Git author. It runs tests (including Electron SQLite tests), type checks, compilation, and NSIS packaging before committing the version and creating an annotated `vX.Y.Z` tag. It uses installed CLI tools directly and does not reinstall dependencies.

Distribute `dist/releases/X.Y.Z/Lynch-X.Y.Z-Setup.exe`. The installer targets Windows x64. Commits and tags remain local; this command does not publish, configure automatic updates, or configure a signing certificate.

If the package runner is unavailable, use `node scripts/release.mjs` with the same arguments. On failure before a commit, the script restores its version edit when safe and leaves diagnostic build output. Do not distribute failed output. If an installer already exists, inspect the previous attempt before retrying. If tagging fails after the commit, repair the tag on that release commit instead of making another version bump.
