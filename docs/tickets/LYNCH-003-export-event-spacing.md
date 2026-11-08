# LYNCH-003 — Separate exported event titles visually

**Type:** Bug

**Status:** Chain-heading correction implemented; automated verification passed

**Branch:** develop

## Context and approach

The printed example shows descriptions running directly into the next bold event title. Titles-only outlines also have no inter-event spacing in prose presets. Add 12 pt before subsequent event titles in both layouts, using paragraph properties rather than empty paragraphs. Preserve existing body line spacing, content ordering, and numbering. First events retain their existing distance from chain headings.

## Acceptance criteria

- The Export Titles button applies the same boundary spacing for Publisher, Literary competition, Editing/proofreading, Treatment/synopsis/character profiles, and Current Lynch formatting; spacing is not competition-specific.
- Subsequent titles have 12 pt space before them in titles-only exports and full exports with event titles enabled, across all presets.
- Full-export titles remain attached to the following description via keep-next.
- Body paragraphs and pagination numbering rules remain unchanged.
- Subsequent chain headings have 12 pt space before them when chains flow on the same page, in both export modes. The first chain and chains explicitly starting on a new page receive no extra top gap in prose presets. Legacy heading spacing stays unchanged.

## Follow-up plan — 8 November 2026

The user's second screenshot identifies a chain heading, not an event title. The first fix covered the wrong boundary and did not resolve the reported issue. Correct the chain-heading paragraph spacing, test both modes with chapter breaks on/off, rebuild, and record the verification limits.

- [x] Add spacing before continuous chain headings.
- [x] Verify both modes across prose presets and preserve explicit chapter starts.
- [x] Rebuild and report results.

Follow-up verification: export suite now passes 51 tests in 4 files; main TypeScript check and electron-vite build passed. Generated OOXML assertions explicitly cover first/subsequent chain headings, both modes, all five presets, and chapter breaks on/off. The user's Google Docs rendering and printed output have not been rechecked. Existing exported documents must be regenerated after restarting the main process.

## Ordered tasks

- [x] Inspect mapper and plan the change.
- [x] Create this ticket before implementation.
- [x] Apply event-boundary paragraph spacing.
- [x] Test generated DOCX paragraph properties and run type checks.
- [x] Record results.

## Test plan

Inspect generated OOXML for both modes and all presets: first title has no added boundary spacing; next title has 240 twips (12 pt); full title retains keep-next. Run export tests and main TypeScript checks.

## Verification

- Follow-up scope confirmation: inspected the shared mapper and purpose-switch defaults. All five purposes already apply 12 pt before subsequent continuous chain headings and subsequent event titles in titles-only mode. Selecting a different purpose keeps titles mode and defaults chain page breaks off. No additional application change was needed. Reran formatting and dialog suites: 39 tests passed across 2 files. Visual confirmation from the user covers competition only; other purposes are verified through generated OOXML, not Google Docs rendering.
- `node node_modules/vitest/vitest.mjs run src/main/export`: 46 tests passed across 4 files, including both modes across all five presets.
- `node node_modules/typescript/bin/tsc --noEmit -p tsconfig.node.json`: passed.
- No printed-output or Word visual inspection performed for this spacing adjustment. Title-page numbering remains unchanged; that is a separate proposed change.
- Restart the development session before re-exporting to load the modified main-process mapper.
