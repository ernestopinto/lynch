# LYNCH-004 — Never number the title page

**Status:** Implemented; automated verification passed

**Type:** Bug / clarified requirement

**Branch:** develop

## Scope and approach

The user now explicitly requires the title page to remain unnumbered in both export modes and all presets. This supersedes LYNCH-001's interpretation of “number all pages.” Keep numbering optional. Separate the title page from the body with a next-page section; attach page-number footers only to the body and start its numbering at 1. No title page means the first content page is page 1.

## Acceptance criteria

- Title pages never contain a page-number footer.
- Numbering enabled: body starts at 1 and continues across chains.
- Numbering disabled: no page-number fields anywhere.
- Both full and titles-only exports obey the rule across presets.
- Dialog says “Number pages” and explains the title-page exception.

## Ordered tasks

- [x] Inspect pagination and create ticket before implementation.
- [x] Separate cover/body sections and update dialog wording.
- [x] Test generated section/footer relationships, numbering on/off, title page on/off, both modes and all presets.
- [x] Run export/dialog tests, type checks, build; record limitations.

## Test plan

Inspect DOCX XML for a footer-free title section, a body-only footer reference and body numbering starting at 1. Check next-page section break replaces the previous manual title-page break. Run relevant regression suites and compile.

## Verification

- Export, shared options and dialog suites: 78 tests passed across 6 files (`node node_modules/vitest/vitest.mjs run src/main/export src/shared/story-export.spec.ts src/renderer/src/components/TheStoryExportDialog.spec.ts`). A sandbox temporary-file rename failure required rerunning outside the sandbox.
- Main and renderer TypeScript checks passed; `node node_modules/electron-vite/bin/electron-vite.js build` passed.
- Test matrix covers both modes, all presets, numbering on/off and supported title-page on/off choices. Legacy does not offer a title page. Cover section has no footer reference; body gets the only page-number footer, starts at 1, and uses a next-page section break without the old extra manual page break.
- Printed/Google Docs/Word pagination has not been visually rechecked for this change. Restart Lynch's development session and generate new documents before checking output; previously exported files are unchanged.
