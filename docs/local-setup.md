# Local installation and development

## Requirements

Use Windows for the supported installer/release workflow. The existing project guidance specifies Node.js 22 or later; `package.json` selects **pnpm 11.0.7** but does not declare a Node `engines` constraint. Use a current Node 22 patch compatible with the locked tools, or a newer compatible release. Verify your installed toolchain rather than assuming every historical Node 22 build works.

```powershell
node --version
pnpm --version
git --version
```

Dependency installation needs network access or an already populated package cache. Native compilation may require Python and Visual Studio C++ Build Tools with the Windows SDK. No separate database server, Docker container, API key, account, or `.env` file is required by the current app source.

## Install and launch from source

Run in the repository root:

```powershell
pnpm install --frozen-lockfile
pnpm dev
```

The lockfile is important: many dependency declarations use `latest`. A frozen install preserves the reviewed dependency set. The root postinstall runs `electron-rebuild --force --which-module better-sqlite3` so SQLite matches Electron's ABI. Do not replace that with a generic Node rebuild. `pnpm-workspace.yaml` disables the package's own better-sqlite3 build and allows selected dependency build scripts; the root rebuild is intentional.

`pnpm dev` compiles main/preload code, starts the renderer development server, and launches Electron. Opening that server URL in a normal browser does not provide `window.storyApi`. `ELECTRON_RENDERER_URL` is used by the development runtime; no manually configured server URL is needed.

Expect the Lynch header, version, **SQLite: OK**, a project selector, chain list, preview, and event canvas. A new user-data profile receives the demo board; an existing profile reuses saved projects.

## Commands

| Command | Purpose |
| --- | --- |
| `pnpm dev` | Development server and Electron app |
| `pnpm typecheck` | Vue/renderer and main/preload TypeScript checks |
| `pnpm test` | Application unit/component suite |
| `pnpm test:watch` | Application tests in watch mode |
| `pnpm test:database` | Real SQLite integration tests using Electron's Node runtime |
| `pnpm test:release` | Release-script tests using temporary repositories |
| `pnpm build` | Type checks and production compilation into `out/` |
| `pnpm preview` | Run the compiled app; build first |
| `pnpm package` | Build and create an unpacked app through electron-builder |
| `pnpm dist` | Build and package using electron-builder configuration |
| `pnpm release` | Version bump, full release checks, Windows installer, local commit and tag |

`package` and `dist` use `dist/` and do not perform the release script's version/tag workflow. See [hosting and releases](hosting-and-releases.md) before creating a distributable version.

## Install the packaged app

Use a successfully generated `dist/releases/X.Y.Z/Lynch-X.Y.Z-Setup.exe` and follow its NSIS installer prompts, then launch Lynch from the installed shortcut. End users do not need Node, pnpm, or a separate SQLite installation. The release script targets Windows x64. Installation location and installer UI follow electron-builder defaults; this repository does not define a custom installation directory.

Validate startup, SQLite health, saving/reopening, and exports in the installed app. Compilation or a successful installer build alone is not proof that installation works.

## Keep test data separate

The source does not configure a separate development database or a dedicated test-profile switch. Both development and installed builds resolve data through Electron `app.getPath('userData')`; do not assume they are isolated. On Windows the usual location for this app is `%APPDATA%\lynch`, but the resolved Electron path is authoritative.

For safe exploratory testing, use a separate Windows account/profile or disposable VM. Otherwise export valuable projects first and use clearly named disposable projects. For a whole-profile backup, fully close all Lynch processes and copy the user-data directory; do not delete a live database or copy only its main file while WAL writes may be active. Details are in [architecture and data](architecture-and-data.md).

## Troubleshooting

| Symptom | Check/action |
| --- | --- |
| `pnpm` unavailable or PowerShell blocks its wrapper | Confirm Node/pnpm on PATH; try `pnpm.cmd` for a blocked PowerShell wrapper. |
| Native module ABI mismatch / better-sqlite3 cannot load | Run `pnpm exec electron-rebuild --force --which-module better-sqlite3`; confirm build prerequisites. |
| Browser shows errors about `storyApi` | Launch via `pnpm dev` or the Electron preview/installed app. |
| “Lynch could not start” | Read the startup dialog; inspect native-module loading and user-data permissions. Preserve the database before investigating schema failures. |
| Missing spelling suggestions | Confirm selected languages, dictionary availability, and Electron's native spelling behavior. Test in Electron, not jsdom. |
| Tests fail with temporary-file `EPERM` or Git permission errors | Check the runner's filesystem/sandbox permissions. Such failures can prevent suites from loading before app assertions run. |
| `pnpm` wrapper hangs but dependencies already exist | Diagnose the package-manager environment; installed CLIs can be run directly as below. This does not install missing dependencies. |

```powershell
node node_modules/vitest/vitest.mjs run
node node_modules/vue-tsc/bin/vue-tsc.js --noEmit -p tsconfig.web.json
node node_modules/typescript/bin/tsc --noEmit -p tsconfig.node.json
node scripts/test-database.mjs
node --test scripts/release.spec.mjs
```

Sources: [package.json](../package.json), [build config](../electron.vite.config.ts), [workspace config](../pnpm-workspace.yaml), [main startup](../src/main/index.ts).
