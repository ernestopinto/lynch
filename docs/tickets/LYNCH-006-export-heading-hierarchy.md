# LYNCH-006 — Make chain headings larger than event content

**Type:** Formatting improvement

**Status:** Implemented; automated verification passed

**Branch:** develop

## Problem and approach

Chain headings and event titles currently share the same 12 pt size in prose exports, obscuring the hierarchy. Explicitly style chain headings at 14 pt bold and event titles/body at 12 pt across both modes and every preset, including legacy. Preserve each preset's font, existing spacing, numbering, and title-page formatting.

## Acceptance criteria

- Chain headings use 14 pt bold; event titles and body use 12 pt.
- Both export modes and all five presets follow the hierarchy.
- Number prefixes inherit their heading/title size; page numbering and stored text are unchanged.

## Ordered tasks and test plan

- [x] Inspect styles and create ticket before implementation.
- [x] Update explicit Word heading styles.
- [x] Assert Heading1/Heading2/body sizes and fonts in generated XML for all presets and modes.
- [x] Run export tests, main type check and production build; record results and limitations.

## Verification

- `node node_modules/vitest/vitest.mjs run src/main/export`: 66 tests passed across 4 files.
- `node node_modules/typescript/bin/tsc --noEmit -p tsconfig.node.json`: passed.
- `node node_modules/electron-vite/bin/electron-vite.js build`: passed.
- Tests verify explicit 14 pt bold Heading1, 12 pt Heading2/body, preset font, and assignment of numbered chain paragraphs to Heading1 across both modes and all purposes.
- Word/Google Docs rendering and physical printing were not checked for this change. Larger chain headings can wrap onto more lines and change pagination. Restart the development session and regenerate exports to apply the change.
