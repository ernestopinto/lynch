# LYNCH-005 — Optional chain and event-title numbering

**Type:** Feature

**Status:** Implemented; automated verification passed

**Branch:** develop

## Context and confirmed approach

User confirmed that “Events” means chain headings and “Titles” means the event titles inside each chain. Add an unchecked export-dialog checkbox for all purposes and both modes. Use plain numeric prefixes without brackets: `1 - Heading`, `1.1 - Title`, `1.2 - Title`, `2 - Heading`, `2.1 - Title`. Full export prefixes only chain headings, even if Include event titles is checked.

Keep the option in the export request only, independent of page numbering. Preserve it when switching purposes and reset it on a fresh dialog. Derive prefixes from existing ordered export content, never stored titles or insertion order. No database changes or new dependencies.

## Acceptance criteria

- Follow-up formatting request: separate every numeric prefix from its heading/title with ` - `, for example `17 - Heading` and `17.1 - Title`, in both modes and all presets.

- Off by default; off leaves exported heading/title text unchanged.
- Titles mode numbers chains from 1 and titles from 1 within each chain.
- Full mode numbers chain headings only; descriptions, notes and optional event titles stay unchanged.
- Works across all five presets; title-page text and page numbering remain independent.
- Export order controls numbering; no mutation of board data.
- Strict IPC validation requires a boolean option.

## Ordered tasks

- [x] Inspect existing export path and confirm terminology.
- [x] Write ticket before implementation.
- [x] Extend request model, validation, defaults and purpose-switch mapping.
- [x] Add checkbox and mode-specific explanation.
- [x] Apply prefixes in document mapping using ordered chain/event positions.
- [x] Test defaults, purpose changes, both modes/all presets, ordering and non-mutation.
- [x] Run tests, type checks and production compilation; record results.

## Test plan

Assert generated XML prefixes against an out-of-order fixture with connectors; reset child numbering per chain; verify disabled output, full mode optional titles and untouched board/title page. Exercise dialog submission and preservation across purposes. Run application tests, both TypeScript checks and build. No database changes require SQLite-specific testing.

## Follow-up tasks — numeric separator

- [x] Add the requested hyphen to chain and event-title prefixes and dialog examples.
- [x] Update generated-document assertions and rerun formatting/dialog tests and build.

Verified: formatting/dialog suites passed 51 tests across 2 files; production build passed. Assertions cover the exact `N - Heading` and `N.n - Title` prefixes across all presets and both modes. No visual re-render was performed for this literal text change.

## Original verification

- `node node_modules/vitest/vitest.mjs run`: 158 tests passed across 19 files.
- Main and renderer TypeScript checks passed.
- `node node_modules/electron-vite/bin/electron-vite.js build`: passed.
- Generated DOCX XML verifies numbering enabled/disabled across both modes and all five presets, ordered connectors, child-number reset, unchanged optional titles in full mode, no board mutation, and independence from page numbering. Dialog tests verify defaults, submission, purpose changes and fresh-dialog reset. Invalid/nonboolean IPC values are rejected.
- No Word/Google Docs visual rendering or physical printing performed for this change. Restart the development session before using the new request contract. No release was created.
