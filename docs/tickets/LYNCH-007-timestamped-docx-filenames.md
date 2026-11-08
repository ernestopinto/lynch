# LYNCH-007 — Date and time in DOCX export filenames

**Status:** Implemented and verified

**Type:** Improvement

**Branch:** develop

## Scope and approach

Append a local date/time mnemonic to the suggested Save As filename for both DOCX export modes and all presets: `Title-YYYY-MM-DD_HH-mm-ss.docx` or `Title-titles-YYYY-MM-DD_HH-mm-ss.docx`. Capture the time when opening Save As. Retain title sanitization, fallback name, and the user's ability to choose the actual path. Project backup exports are outside this DOCX formatting change.

## Acceptance criteria

- Both modes get a zero-padded, filesystem-safe local timestamp with seconds.
- Titles-only retains its identifying `-titles` suffix before the timestamp.
- Filename generation is a pure helper; the service handles the save workflow.
- Cancellation, chosen output path and write failures remain unchanged.

## Ordered tasks / tests

- [x] Inspect filename generation and write ticket.
- [x] Extract filename helper and add timestamp.
- [x] Test both modes, sanitization, fallback and local padded date/time; verify actual chosen path is respected.
- [x] Run export tests, type check and build; record results.

## Verification

- `node node_modules/vitest/vitest.mjs run src/main/export`: 69 tests passed in 5 files.
- Main TypeScript check and electron-vite production build passed.
- Unit tests use local Date construction to verify padding independently of host timezone. Service tests freeze the clock and verify Save As suggestions and writing to the user-selected path.
- Actual native Save As UI was not manually retested. Timestamp precision is seconds, not a uniqueness guarantee; normal overwrite confirmation still applies if names coincide. Restart the development session to load the updated main process.
