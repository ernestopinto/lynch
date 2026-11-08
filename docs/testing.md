# Testing Lynch

## Automated checks

Run from the repository root after dependency installation:

```powershell
pnpm test
pnpm test:database
pnpm typecheck
node --test scripts/release.spec.mjs
pnpm build
```

Stop and investigate any failed command before treating the baseline as validated. `pnpm build` repeats type checking before compilation. It does not run the test suites or produce an installer.

| Suite | Coverage and boundary |
| --- | --- |
| `pnpm test` | 15 spec files at this baseline: graph ordering/validation, schemas, board/project/app stores, note mapping/editing, selected Vue dialogs/components, export mapping/services, native menu logic. Uses jsdom and mocks at native boundaries. |
| `pnpm test:database` | 8 integration cases using real better-sqlite3 in Electron's Node runtime: notes round-trip/reopen, adding notes storage to existing schema, deletion cascades, validation, transactional rollback, portable import and overwrite conflicts. Uses temporary databases. |
| `pnpm typecheck` | `vue-tsc` for renderer/shared code and `tsc` for main/preload/shared code. |
| `node --test scripts/release.spec.mjs` | 6 release-script tests: versions, dirty trees, duplicate tags, simulated success and tool failures. Uses temporary Git repositories and fake build tools. |

Application Vitest discovery is restricted to `src` specs. Database integration files have their own configuration and must be run separately. Do not run SQLite integration tests with a generic Node runtime against a binary rebuilt for Electron. There is no automated full Electron UI/installer end-to-end suite configured.

## Manual smoke test

Use a disposable profile/VM for first-launch, destructive, installer, or migration testing. For ordinary UI testing, create clearly named test projects and back up existing work first. Do not erase the normal user-data directory to force first-run behavior.

| Scenario | Actions | Expected result |
| --- | --- | --- |
| Fresh launch | Start with an unused profile | “Demo Story”, two chains, five events, three connectors, SQLite OK. |
| Empty project | New project “QA Story” | Empty board; adding an event without a chain produces a warning. |
| Chain management | Add two chains, rename one, drag their order | Selection, names, and preview section order update. |
| Event editing | Add three events to one chain; edit titles and multiline text | Text updates preview immediately; sequential links appear. |
| Layout persistence | Move/resize cards, Save, close and reopen | Saved content, positions, dimensions, and remembered project return. |
| Canvas controls | Pan/zoom, fit view, add an event | New card appears near visible top-left; editing text does not drag the canvas. |
| Valid graph edit | Remove a connector and reconnect free endpoints in the same chain | Reading order follows links, not x/y coordinates. |
| Invalid graph edit | Attempt self-link, cycle, branch, merge, and cross-chain connection | Rejected with useful warning; no invalid manual edge added. |
| Load normalization | Delete a sequential link, save, reopen | Record whether normalization restores it and marks board dirty; this is current behavior to account for. |
| Notes | Add/edit/delete a word and multiword annotation; hover | Highlight and popover match the note; content survives save/reopen. |
| Note editing boundaries | Insert before/inside annotation, remove annotated text, undo/redo, paste multiline/Unicode text | Ranges stay attached correctly or are removed with deleted text; no stale/overlapping notes. |
| Native spelling | Misspell a word, right-click, replace it, add a dictionary word, change language, restart | Native suggestions/actions work; language choice persists. Check pt-PT on a new profile. |
| Unsaved guards | Edit then switch/create/import/close; exercise Save, Discard, Cancel | Save persists then continues; Discard continues without saving; Cancel stays. Failed save must keep the work open. |
| Full DOCX | Choose a preset; export with notes disabled, then enabled; open both in Word or compatible reader | Preset formatting, chain headings, ordered descriptions; optional italic bracketed notes only in the second output. |
| Titles DOCX | Export titles with a chosen preset | Same formatting workflow; chain headings and event titles, with no descriptions/notes. |
| Optional numbering | Export with Number pages off and on, with/without a title page | Off: no numbers. On: consecutive footer numbers from 1 on content pages; title pages remain unnumbered. Choice survives preset changes. |
| Portable round trip | Export `.lynch`, import into disposable profile | Project content, IDs, notes, chains, connectors, and layout preserved. |
| Import collision | Import same project twice; decline, then approve overwrite on test data | Decline keeps data; approval replaces the matching project ID. |
| Invalid/canceled transfer | Cancel open/save dialogs; import malformed or unsupported file | No accidental data changes; invalid file yields an error. |
| Destructive controls | Delete a test event/chain/project; test deleting the final project | Children/connectors disappear consistently; final project deletion creates Untitled Project. Chain/event delete lacks a confirmation step. |
| Layout responsiveness | Test minimum window 960 × 640, around 1280 width, maximized, and Windows display scaling | Controls remain reachable; stacked/wide layouts and collapse/hide controls work. |
| Packaged install | Install/launch the built EXE in disposable profile | App starts without dev tooling and passes save/reopen/export checks. |

## Verification record — 8 November 2026

During this documentation audit, installed CLI entry points were used because the pnpm wrapper stalled and ultimately failed to fetch its runner from the npm registry in the restricted execution environment:

- Application tests: **81 passed across 15 files**.
- Electron SQLite integration tests: **8 passed**.
- Release-script tests: **6 passed**.
- Renderer and main/preload type checks: passed.

Initial sandbox runs failed on temporary-file rename and temporary Git configuration permissions. The test suites passed when rerun with the required permissions. These were runner restrictions, not failing application assertions.

No interactive UI smoke test, production compilation, installer generation, installation, or launch was performed as part of this documentation audit. The manual matrix above is a test plan, not a claim that every scenario has passed.

When reporting a future test run, include app version/commit, Windows version/scaling, Node/pnpm versions, whether it was development or installed, profile freshness, exact commands, results, and any untested areas.

## LYNCH-001 implementation verification — 8 November 2026

The expanded suite passes **128 application tests across 19 files**, plus **8 SQLite integration tests**. Both type checks and production compilation passed. New coverage includes strict export options, all five presets × both content modes × numbering on/off, generated styles/footer/metadata XML, anonymity, note range mapping, dialog state/focus, and export snapshot/error handling.

Compiled Electron was smoke-tested in `dist/qa/profile`, separate from normal user data. A 960 × 640 layout issue found during testing was fixed and the smoke test rerun successfully. Six exports were generated through the UI with deterministic Save As destinations; native Save As opening/cancellation was additionally tested through Windows UI automation. Microsoft Word rendered all six samples (17 pages) and every page's footer was checked against the numbering option. Sample artifacts and local QA scripts are in ignored `dist/qa/`.

The bundled LibreOffice renderer could not run because LibreOffice is not installed; Word was used instead. A new installer, other office suites, exhaustive Windows scaling combinations, and the OS overwrite confirmation were not tested. File-generation/write failures are covered by automated service tests. No release was created.
