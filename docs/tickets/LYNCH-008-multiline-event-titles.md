# LYNCH-008 — Multiline event titles with spelling suggestions

**Type:** Feature

**Status:** Implemented and verified

**Branch:** develop

## Problem and approach

The single-line event-title input clips long titles and lacks the event-text editor's spelling menu integration. Reuse EventTextEditor in a title presentation with a distinct accessible label, bold 14 px text, wrapping, explicit newlines and native spellcheck. Disable note creation for titles, whose model stores plain text only. Retain the existing Portuguese/language selection, suggestions, dictionary and undo/redo behavior through the shared editor/menu.

In expanded cards bound title height with scrolling to leave room for the description. In collapsed cards allow titles to grow with their content. Refresh Vue Flow geometry when title, card width or description visibility changes. Keep pointer/keyboard/wheel interactions within the editor. No database or IPC schema changes.

## Acceptance criteria

- Titles wrap and support Enter/Shift+Enter and multiline paste, preserving plain text/newlines in the existing title field.
- Spelling is enabled and right-click/keyboard menus offer existing correction/language/dictionary behavior; no Add note action for titles.
- Corrections support undo/redo and update the title through the existing store path.
- Event descriptions and note editing keep working unchanged.
- Long titles remain usable in expanded/collapsed and resized cards.

## Ordered tasks and tests

- [x] Inspect title UI, model and spelling integration; create ticket.
- [x] Add reusable editor presentation and optional notes capability.
- [x] Replace title input and update geometry tracking.
- [x] Test multiline editing, spellcheck/menu behavior, undo, no title notes, and title store wiring.
- [x] Run application tests, type checks and build; record actual verification and limits.

## Verification

- `node node_modules/vitest/vitest.mjs run`: 168 tests passed in 21 files.
- Renderer and main TypeScript checks passed; electron-vite production build passed.
- Component tests verify explicit newlines, spellcheck attributes, spelling correction/undo, absence of title note actions, saved-text updates and store wiring. Existing description-note tests remain passing.
- `node dist/qa/title-smoke.cjs`: compiled Electron with isolated profile passed multiline keyboard entry, wrapping, bounded title scrolling, visible description, save/reload, and collapsed-title expansion. Inspected `dist/qa/multiline-title.png`; long title and connector layout appeared correct.
- Initial QA assertion expected CSS pre-wrap; Tiptap uses the equally suitable break-spaces. Corrected that assertion. Cleanup destroys only the disposable QA window to avoid its unsaved-changes prompt.
- Native dictionary suggestion contents/language switching were not manually rechecked; titles reuse the existing native spelling service and language settings. No user-profile data was altered. No database changes, new dependencies or release.
