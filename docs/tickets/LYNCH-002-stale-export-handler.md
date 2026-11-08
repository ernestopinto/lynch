# LYNCH-002 — Recover exports after an Electron main-process update

**Type:** Bug

**Status:** Verified in a fresh process; user development session requires restart

**Branch:** develop

## Problem and approach

Every new formatting combination fails with `Invalid story export option.` in the existing development instance. That error belongs to the previous boolean-only IPC handler. The new renderer sends a structured options object, while the Electron main process started at 14:47 on 8 November still runs the old handler. Current source and compiled main use `parseExportOptions` instead.

The development command refreshes renderer code but does not watch/restart main and preload by default. Fully restart the development session after main/preload contract changes. Save any unsaved work first; reloading the renderer alone is insufficient. Do not force-kill the user's active session or change the export contract to accommodate obsolete code.

## Scope and acceptance criteria

- Confirm the reported publisher titles-only selection is valid at both request boundaries.
- Verify a fresh Electron process exports that selection successfully.
- Document the required restart; preserve user data and existing feature work.
- No release, database changes, or automatic app restarts.

## Ordered tasks

- [x] Inspect current branch, source, compiled handler, and running process.
- [x] Record diagnosis and recovery approach before changing code.
- [x] Add a regression test for the reported options.
- [x] Run targeted tests and a fresh-process export smoke check.
- [x] Report results and user-session restart requirement.

## Test plan

Validate publisher + titles-only + title page + named author + all-page numbering + continuous chains, then exercise the same configuration through a newly launched isolated Electron instance. Avoid the user's working database.

## Verification and recovery

- `node node_modules/vitest/vitest.mjs run src/shared/story-export.spec.ts`: 17 tests passed.
- `node dist/qa/export-regression.cjs`: fresh compiled Electron, isolated QA database, six successful DOCX exports across both modes and all five presets. The publisher outline used Suor, Ernesto Pinto, title page on, numbering on, anonymous off, and chain breaks off. Save destinations were controlled by the QA runner. Cancellation and minimum-size dialog checks also passed.
- Existing user process was left open to preserve unsaved work. Recovery: cancel the export dialog, save the project, close Lynch, stop the existing development command, and start `pnpm dev` again. A browser/renderer refresh does not replace the main-process IPC handlers.
- No application behavior change was necessary; added regression coverage. User-session recovery remains pending that restart.
