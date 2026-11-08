# LYNCH-001 — Choose purpose-based formatting before DOCX export

> Pagination requirement superseded by [LYNCH-004](LYNCH-004-unnumbered-title-page.md): title pages are always unnumbered; optional body numbering starts at 1 in both export modes. Earlier all-page numbering decisions below are retained as implementation history.

**Type:** Story

**Status:** Implemented and verified — unreleased

**Priority:** Proposed: High

**Created:** 8 November 2026

**Baseline:** Lynch 0.1.1, current branch `develop`

**Tracking:** Local Jira-style ticket; no Jira issue has been created.

## User story

As a writer, I want to choose a formatting/submission preset before exporting either my full story board or its titles-only outline, so that the resulting Word document suits its intended recipient and purpose without repetitive manual formatting.

## Context and evidence

Both existing buttons live in [WorkspaceView.vue](../../src/renderer/src/views/WorkspaceView.vue). They call the board store, preload/IPC, and `StoryExportService`, which delegates document construction to `story-document.mapper.ts`.

Current behavior:

- **Export .docx:** native confirmation with Include Notes, then a save dialog. Outputs chain headings and event descriptions, omitting event titles and blank descriptions.
- **Export Titles .docx:** save dialog directly. Outputs chain headings and event titles, including events with no description; excludes notes.
- Default body font is Courier New 12 pt. Page geometry, manuscript spacing, title pages, and footer numbering are not explicitly configured.
- Both exports use an in-memory snapshot and do not save or clear the board's dirty state.

Reference supplied by Ernesto: `Suor-formatting-guide-EN.pdf`, one page, “SUOR PROJECT — Formatting and export”, at `C:/Users/pinto/Desktop/Suor-formatting-guide-EN.pdf`. Its text and rendered page were inspected. This ticket records the relevant requirements so implementation does not depend on the desktop file being present. The attached screenshot identifies the two existing entry points.

The guide is reference material, not an instruction to change other app behavior or an authoritative current rulebook for each named recipient. Its central condition is that the recipient's instructions take precedence. The guide's external references were not independently audited.

## Confirmed scope

Ernesto selected **DOCX presets first** on 8 November 2026. Implementation was authorized after ticket review, including optional numbering of every page. The proposed defaults below were adopted for this iteration.

### In scope for implementation

- Keep both existing export buttons; insert one shared export-options dialog before the native save dialog.
- Separate content mode (full / titles only) from formatting purpose.
- Provide the four DOCX-compatible purposes below and a clearly named legacy formatting option.
- Apply actual Word page, paragraph, typography, title-page, and pagination settings, not just descriptive labels.
- Add an optional **Number all pages** checkbox in the pre-save export-options dialog, available for both export modes and every preset. Default unchecked: no page numbers. When checked, number every page consecutively from 1, including the title page when present.
- Support title/author or pen name, optional title page, anonymous export, body spacing, and explicit chain/scene layout choices described below.
- Consolidate Include Notes into the new dialog for full exports; remove the redundant old confirmation.
- Validate options at the main-process boundary and preserve existing cancellation, error, ordering, Unicode, and note behavior.
- Add automated coverage plus visual inspection of generated DOCX samples; update feature/testing documentation.

### Out of scope

- PDF generation, print workflow, screenplay generation/Celtx integration, or a claim of screenplay compliance from merely choosing Courier.
- Automatic submission, external recipient-rule lookup, length-limit enforcement, synopsis/biography generation, or selecting manuscript samples.
- A general template designer, arbitrary fonts/margins editor, remembered presets, project-schema changes, database migrations, or changes to `.lynch` files.
- Rendering the board diagram, exporting every technical event field, modifying source text, or modifying the on-screen preview.

The dialog should explain that PDF and screenplay workflows are not supported in this iteration, rather than offer a selectable preset that cannot be fulfilled. The guide recommends PDF for reading/printing; legacy DOCX is a compatibility choice, not fulfillment of that PDF recommendation.

## Proposed approach

### 1. Export interaction

```text
Export .docx OR Export Titles .docx
    -> Shared Export document dialog (mode fixed by clicked button)
    -> Choose purpose and review effective settings
    -> Confirm Export
    -> Native Save As (.docx)
    -> Generate/write document or show an actionable error
```

The dialog shows the export mode and preset explanation, a concise formatting summary, only relevant options, and Cancel / Export actions. Use accessible labels, keyboard focus management, Escape cancellation, and focus restoration to the initiating button. Disable duplicate submission while exporting.

Draft options stay local to the dialog and reset on each opening in this iteration. Start on Standard prose / Publisher as the proposed default. Changing presets resets preset-controlled values to the new defaults while preserving user-entered title/author and the Number all pages checkbox; the summary must always reflect the effective configuration. Page numbering is a user option, not imposed by a preset. Confirming captures the board snapshot and options together. Canceling either dialog writes no document and changes no project data.

### 2. Formatting purposes

| Choice | Reference requirements | Proposed implementation/defaults |
| --- | --- | --- |
| Publisher — novel / short story | Standard prose; title and author on title page unless instructed otherwise; DOCX/PDF as requested | Standard prose profile; title page on; project name prefills editable export title; author/pen name entered explicitly. |
| Literary competition | Follow the competition rules; standard prose fallback; check margins, length, pagination, pen name, filename, metadata | Standard prose fallback; anonymous on by default; title page off by default. Explain that recipient-specific deviations must be checked; do not claim universal compliance. |
| Editing / proofreading | Standard prose; double-space when editor requests it; editable DOCX | Standard prose; choose 1.5 or 2.0 line spacing, default 1.5; title page off; notes optional. Produces editable text without automatically enabling Track Changes. |
| Producer / competition — treatment, synopsis, character profiles | A4, Times New Roman 12 pt, 2.5 cm margins; 1.5 spacing for prose treatment; identify document type on title page | Choose Treatment / Synopsis / Character profiles; title page on with type label; 1.5 spacing. Apply shared prose paragraph defaults where the guide is silent and label these as Lynch defaults. This formats existing content; it does not generate or classify it. |
| Current Lynch formatting | Compatibility option, not a submission standard | Preserve current Courier New 12 pt body, chain headings, paragraph spacing, and current lack of added title page. Footer numbering remains off unless Number all pages is checked. Keeps existing users an unchanged formatting path by default. |

### 3. Concrete standard prose profile

The reference specifies A4 portrait; Times New Roman 12 pt; 1.5 line spacing; 2.5 cm margins on all sides; left alignment; 1–1.25 cm first-line indentation; no blank lines between paragraphs; a new page per chapter; `* * *` for scene breaks; footer page numbers hidden on the title page.

**User requirement overrides the guide's numbering convention:** numbering is optional; when enabled, all pages are numbered, including the title page. Do not hide the title-page number or restart numbering at the body.

Proposed choices where the guide gives a range or omits a detail:

- Default first-line indentation: **1.25 cm** (within the guide's range).
- Body spacing before/after: **0 pt**; use paragraph properties rather than inserted blank paragraphs.
- Editing profile supports **2.0** spacing on request. Other prose presets use **1.5**.
- Footer numbering: controlled by **Number all pages**, default unchecked. When checked, use centered Arabic PAGE fields on every page, starting at **1** on the first document page and continuing across title/body/chain sections. When unchecked, emit no page-number fields.
- Title page: export title, optional author/pen name when not anonymous, and required document-type label for treatment/synopsis/profiles. Page is separate from body; exact title-page arrangement is a Lynch design choice, not dictated by the guide.
- Explicitly style headings and title-page text so Word's default theme does not substitute a different font/color. Heading layout is separate from indented body paragraphs.
- Do not alter board text or store export metadata in the project.

### 4. Map board content without assuming writing structure

Content mode and layout are independent. The preset applies to both full and titles-only documents; titles-only remains an outline, not a complete manuscript or synopsis.

**Event titles:** the user's description expects titles plus descriptions in full export, but current code intentionally omits titles. Proposed resolution: add an **Include event titles** checkbox in full mode, default **off** to preserve existing content behavior. The user can enable it for title + description output; title-only mode always includes titles. This proposed default was adopted for the authorized implementation.

**Chain boundaries:** chains are not explicitly chapters in the data model. Offer **Start each chain on a new page**, with copy “Treat chains as chapters”. Proposed defaults: on for full publisher/competition/standard editing exports; off for titles-only outlines and treatment/synopsis/profile exports. When off, retain section headings without forced page breaks. Do not add a page break before the first body chain that would create a blank page.

**Event boundaries:** offer **Separate events with scene breaks (`* * *`)** in full mode, off by default because events need not be scenes. When enabled, insert a centered, non-indented separator only between emitted events within a chain, never at the start/end. Titles-only has no scene-break option. Preserve a standalone `* * *` already in source text and avoid adjacent duplicate separators.

**Paragraphs:** use a dedicated pure mapper to convert plain event text into Word paragraphs for prose presets. Proposed rule: normalize CRLF/CR to LF; each nonempty text line becomes a paragraph; blank lines do not create extra blank paragraphs. Scene breaks come from the explicit option or a standalone `* * *` line, not from guessing. Preserve internal spaces and Unicode; never rewrite the source. Legacy formatting retains its existing newline behavior. Map note offsets against original text before trimming/line splitting so accents, emoji, and notes spanning lines do not shift.

**Notes:** full mode offers Include Notes, default off, retaining italic bracketed inline notes when enabled. Titles-only always excludes notes regardless of stale/tampered input. Note placement is after the annotated text range and must survive paragraph conversion.

### 5. Author/anonymous handling and submission guidance

- Never infer the writer's name from the OS account, Git author, or global guidelines.
- Anonymous mode disables and omits the supplied author/pen name from visible title-page content and generated creator/last-modified-by properties. Review all generated package metadata, not just visible text.
- Explain that anonymous export cannot remove names already in manuscript text, note text, document title, or a filename chosen by the user. Include Notes remains opt-in and its contents remain user-authored.
- For a publisher title page, request an author/pen name unless anonymous mode is selected. Required title/type fields must be validated with trimmed nonempty values and reasonable length limits defined in the schema.
- Show purpose-specific guidance from the PDF, including recipient-required file types and supporting materials. Do not imply Lynch supplies a sample, synopsis, CV, or compliant PDF just by selecting a purpose.

### 6. Implementation boundaries

| Area | Planned responsibility |
| --- | --- |
| Shared export contracts/schema | Runtime `as const` purpose/mode identifiers with derived types; validated export-request DTO; reject unknown options and incompatible combinations. Replace positional booleans. |
| Renderer export dialog | UI only: draft fields, effective-settings display, focus/cancel/submit events. Naming proposal: `TheStoryExportDialog.vue`. |
| Renderer store / export facade | Orchestrate snapshot + request, loading/error state, and IPC call. Pure helpers resolve defaults/option normalization outside components. |
| Preload / `StoryApi` | Carry typed serializable request; update signature consistently with main handlers. |
| Main IPC | Validate board and options, map request DTO into internal export configuration; retain window/sender validation. |
| Export profile resolver / mapper | Pure purpose-to-format mapping and explicit measurement conversions; no native dialogs or filesystem access. |
| Story document mapper | Build content/sections/styles/footer fields from resolved options; keep text/note mapping separate from presentation assembly. |
| Story export service | Native save dialog, document packing/writing, cancellation and failures. No duplicate purpose/notes confirmation. |

Reuse the existing `docx` library; no new dependency is expected. Inspect installed types/API during implementation before committing to section/page-number details. Use a dedicated test helper to inspect DOCX package XML beyond `word/document.xml` (styles, settings, footers, and core metadata).

## Acceptance criteria

1. Both buttons open the same options UI before any save dialog, with the correct immutable content mode and accurate mode description.
2. All five listed choices produce DOCX; purpose, formatting values, and recipient guidance are visible. PDF/screenplay output is clearly unavailable.
3. Standard prose exports explicitly contain A4 portrait geometry, 2.5 cm margins, Times New Roman 12 pt, left alignment, 1.25 cm first-line body indent, zero inter-paragraph spacing, and 1.5 line spacing; editing can select 2.0.
4. Both modes honor the selected preset. Full content and titles-only remain distinct; ordering follows existing chain/connector logic, independent of canvas position.
5. Title-page visibility/content, author/pen name, document type, and anonymous mode match effective options. Number all pages is available for both modes and every preset, starts unchecked, and survives preset changes within the dialog. Checked: every page, including any title page, has consecutive footer numbering from 1 without section restarts. Unchecked: no page-number fields are generated.
6. Chapter breaks and event scene separators follow the explicit switches, with no unintended blank pages or leading/trailing/duplicate separators.
7. Full export's Include event titles and Include Notes options work independently. Titles-only never exports event descriptions or notes.
8. Unicode, special characters, multiline text, empty descriptions, and note ranges remain correct after conversion; no content/model mutation occurs.
9. Anonymous output omits supplied author identity in generated metadata/title-page fields. UI accurately explains that text/notes/filenames are not anonymized.
10. Invalid IPC options fail before file generation; canceling either dialog writes nothing; write/generation errors clear busy state and surface an actionable error. Duplicate clicks cannot start simultaneous exports.
11. Export uses current unsaved content without saving it or clearing its dirty state. Project import/export and stored boards remain unchanged.
12. Current Lynch formatting reproduces existing formatting when selected with existing content options; existing export regressions pass with updated request signatures.
13. Focus behavior and the options UI work at the supported 960 × 640 minimum window size and with keyboard navigation.
14. Automated checks pass and representative generated DOCX files have been visually inspected in an available Word-compatible renderer, with the renderer and any pagination differences recorded.

## Ordered implementation tasks

- [x] **1. Inspect and plan:** review supplied guide/screenshot and export code/tests; confirm DOCX-only scope; create this ticket.
- [x] **2. Review proposed defaults:** settle full-export title inclusion, chain-as-chapter defaults, paragraph/newline treatment, and default preset. Update this ticket before coding any changed interpretation.
- [x] **3. Define contracts and domain configuration:** introduce mode/purpose constants, request schema, DTO-to-configuration mapping, and pure preset/default helpers; specify field limits and compatibility validation.
- [x] **4. Build the options dialog:** integrate both buttons; implement conditional fields, optional Number all pages checkbox, preset summary, recipient guidance, accessibility, and local draft state.
- [x] **5. Wire export orchestration:** pass structured options through store/preload/main; capture snapshot on confirm; consolidate notes selection and remove the old confirmation; preserve busy/cancel/error behavior.
- [x] **6. Implement document formatting:** profile resolver, content/annotation paragraph mapper, styles, page geometry, title sections, optional continuous page-number fields on all pages, headings, chapter/scene options, author metadata, and legacy compatibility.
- [x] **7. Add targeted automated coverage:** schemas/defaults, dialog interactions, orchestration, service cancel/error behavior, and generated OOXML for the purpose × content-mode matrix.
- [x] **8. Run checks and visual acceptance:** application suite, type checks, build, SQLite regression suite; render representative DOCX outputs and smoke-test actual Electron dialogs and exports.
- [x] **9. Document and close:** update feature/testing/current-status guides; record commands, results, visual evidence, limitations, and acceptance-criteria status here. No release unless separately requested.

## Test plan

### Automated

- Parameterize every preset across full/titles-only modes. Assert the resolved settings and relevant OOXML (page dimensions/margins, font, alignment, indentation, line/paragraph spacing, page breaks, footer fields, title section, continuous numbering without section restarts).
- Cover Number all pages checked/unchecked, with/without a title page, across both modes and every preset. Assert numbering starts at 1 and includes the title page when enabled, and no page-number fields exist when disabled. Verify unchecked initial state and preservation of the choice on preset changes.
- Cover optional title page, author/pen name, anonymous metadata, document-type label, editing 1.5/2.0, optional event titles, chapter breaks, scene separators, notes on/off, and legacy format.
- Use fixtures with out-of-order chains/connectors, empty titles/descriptions, CRLF/LF, blank lines, literal scene separators, Portuguese accents, emoji, XML-sensitive text, and notes spanning line boundaries.
- Verify dialog defaults on reopen/preset change, conditional field validation, Escape/focus restore, cancel, double submission, snapshot timing, and dirty-state preservation.
- Mock native Save As cancellation and file-write/generation failure. Assert no output on cancellation and no stale loading state on failure.
- Validate unknown presets, malformed options, and incompatible titles-only payloads at the IPC boundary.
- Run `pnpm test`, `pnpm typecheck`, `pnpm build`, and `pnpm test:database` (installed CLI fallback if the wrapper fails). Release-script tests only if release tooling changes; none is planned.

### Manual and visual

- Use a disposable QA project with multiple chains, several pages of prose, notes, Unicode, and long headings. Exercise both real export buttons and native save dialogs.
- Visually inspect publisher full + title page, anonymous competition full, double-spaced editing + notes, treatment + type label, a titles-only outline, and legacy output. Cover remaining preset/mode combinations with automated checks and spot-check as needed.
- Check A4 page size/margins, font availability, indentation/spacing, chapter starts, scene separators, title overflow, and no clipped text or accidental blank pages. With numbering enabled, verify consecutive footer numbers on every page including the title page; with it disabled, verify no page numbers appear. Confirm editable/selectable content.
- Open output in Microsoft Word when available; use LibreOffice or another compatible renderer as an additional/fallback check, recording which was used. OOXML assertions alone do not establish visual pagination.
- Test at 960 × 640, keyboard-only navigation, cancellation at both stages, existing-file overwrite prompt, unavailable output location, and repeated export while the board has unsaved edits.

## Adopted implementation decisions

Confirmed: DOCX-only iteration and optional page numbering through the pre-save checkbox, numbering all pages when enabled. The following ticket defaults were adopted when implementation was authorized:

1. Full exports continue to omit event titles by default, with a checkbox to include them. If title + description should become the default, revise acceptance expectations explicitly.
2. Standard prose full exports treat chains as chapters by default, but the user can turn this off. Titles-only outlines keep chains continuous by default.
3. Each source newline becomes a prose paragraph and empty lines are collapsed; legacy output preserves existing line-break behavior. There is no paragraph/scene model in the board today.
4. Publisher / Standard prose is the initial preset; no preference persistence in this iteration.

## Verification record

See the implementation verification record below.

### Implementation results — 8 November 2026

- Implemented on `develop`; package version remains 0.1.1. No new dependencies, schema changes, release commit/tag, or installer.
- Both entry points open `TheStoryExportDialog.vue`. Draft options are UI-local; shared pure helpers handle defaults/validation and map the request DTO at IPC boundaries. The export service only handles native Save As, packing, and writing. Content/range mapping and profile resolution have dedicated helpers.
- Adopted the proposed defaults: publisher first; full event titles opt-in; chapter starts on for full publisher/competition/editing; source lines become prose paragraphs; no preference persistence. Page numbering is off by default for all purposes, retained across purpose changes, and includes every page when enabled.
- Implementation detail: title and body share one Word section with an explicit page break before the body. This replaces the proposed separate-section approach and avoids accidental numbering restarts or first-page footer suppression. Chapter breaks do not create new numbering sections.
- The minimum-size Electron test exposed footer overlap caused by fieldset scrolling. Fixed by using a separate scroll container and a fixed action footer; rerun passed.

| Check | Command / method | Result |
| --- | --- | --- |
| Application suite | `node node_modules/vitest/vitest.mjs run` | 128 passed, 19 files |
| Renderer types | `node node_modules/vue-tsc/bin/vue-tsc.js --noEmit -p tsconfig.web.json` | Passed |
| Main/preload types | `node node_modules/typescript/bin/tsc --noEmit -p tsconfig.node.json` | Passed |
| Real SQLite regression | `node scripts/test-database.mjs` | 8 passed |
| Production compilation | `node node_modules/electron-vite/bin/electron-vite.js build` | Passed |
| Compiled Electron smoke | Local Playwright Electron runner in `dist/qa/export-smoke.cjs`, isolated `dist/qa/profile` | Both modes, five presets, six outputs, numbering, 960 × 640 layout, Escape/focus restoration, deterministic Save As destinations and canceled save passed |
| Native Windows Save As | Separate isolated Electron run; actual native dialog opened and Cancel selected via Computer Use | Returned cleanly to board, no file written |
| Visual DOCX verification | Microsoft Word opened each sample, updated fields, and exported local QA PDFs; pypdfium2 rendered page images | Six samples / 17 pages reviewed; no clipping or unintended blank pages observed |
| Numbering after Word pagination | Footer-region extraction of every rendered page | Correct sequence including title pages when checked; no numbers when unchecked |
| Whitespace | `git diff --check` | Passed |

Acceptance criteria 1–14 are covered by the automated and smoke/visual checks above. Service tests simulate generation/write failures; matrix tests inspect document/styles/footer/core metadata XML. QA samples cover publisher numbered with title page (4 pages), competition unnumbered (3), editing double-spaced with notes (4), treatment numbered (3), titles outline unnumbered (1), and legacy (2). Artifacts and temporary QA scripts stay in ignored `dist/qa/` rather than source control.

Environment limitations: `render_docx.py` requires LibreOffice, which is absent on this host, so Microsoft Word was the rendering fallback. Other office suites, exhaustive Windows display scaling, OS overwrite confirmation, and a newly packaged installer were not tested. Release-script tests were not rerun because release tooling did not change. The normal user profile/database was not used for QA.
