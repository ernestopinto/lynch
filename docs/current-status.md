# Current development status

Snapshot reviewed on **8 November 2026**: package **0.1.1**, current branch **develop**, HEAD **25de8a3** (`Release v0.1.1`), with local tag `v0.1.1`. The working tree was clean before documentation changes. A local tag is not evidence of remote publication or installer smoke testing.

## Implemented baseline

### Unreleased update — LYNCH-001

Purpose-based DOCX formatting is implemented on `develop`: both export buttons now open a shared settings dialog with five formatting choices, optional title pages/author metadata, anonymous mode, chapter/scene controls, optional event titles/notes, and opt-in numbering of content pages starting at 1, with title pages always unnumbered. No database migration or dependency change was needed. Package version remains 0.1.1 until a release is requested.

Verification: 128 application tests, 8 SQLite tests, both type checks, and production compilation passed. Compiled Electron smoke testing used an isolated profile, exercised all five presets and both modes, checked 960 × 640 dialog layout and focus/cancellation, and generated six samples. Microsoft Word rendered 17 pages for layout and numbering checks. Native Save As cancellation also passed. See [the ticket](tickets/LYNCH-001-docx-export-formatting-presets.md) for scope and remaining environment limitations.

### Original 0.1.1 snapshot

Lynch has a working local writing/planning feature set in source: project CRUD and remembered selection; event cards with editable text, positions and sizes; ordered chains and connector validation; text annotations and native spelling menus; reactive story preview; DOCX body/title exports; portable project transfer; SQLite persistence, schema upgrades and transactional saves; unsaved-work guards; and a Windows release script.

The earlier README described only a “FASE 1 technical foundation”. That description was stale and has been corrected. There is no authoritative product-phase roadmap in the reviewed repository, so this guide does not assign a new phase or claim production readiness.

## Verified versus unverified

The documentation audit passed 81 application tests, 8 real SQLite integration tests, 6 release-script tests, and both type-check targets. See the [testing record](testing.md) for environment limitations and exact boundaries. Production build and interactive/installed behavior were not exercised in this audit.

## Current limitations

- One local desktop workspace; no hosted backend, accounts, collaboration, cloud sync, or remote project access.
- Manual story writing and deterministic assembly; no AI writing integration.
- Plain-text event content with annotations; no rich-text document authoring, media attachments, or character/location database.
- Linear chains only; branching, merging, and cross-chain links are rejected by manual connection rules.
- Explicit board saving; no periodic autosave, automatic backups, version history, or board-wide undo.
- No DOCX import, PDF export, or automatic update service in the source.
- Windows x64 release workflow only; other platform installers and signing/distribution infrastructure are not established.
- Store code contains event-to-chain movement logic, but the current event card does not expose a move-to-chain control. Treat it as an internal capability, not a documented UI workflow.

## Upgrade planning notes

These are code-review observations and test priorities, not newly reproduced production defects or an approved implementation backlog.

| Area | Current behavior / reason to review |
| --- | --- |
| Connection normalization | Loading/adding events fills sequential gaps using creation order and available endpoints. It can restore intentionally removed links and uses a separate path from manual cycle validation. |
| Saving while editing | Save captures a snapshot and clears dirty state after IPC resolves; it does not track a revision token. Regression-test edits that occur during a pending save. |
| Persistence scale | Each save replaces all child rows for a project in one synchronous main-process transaction. Large manuscript/graph performance is not benchmarked. |
| Destructive actions | Event/chain deletion has no confirmation and no board undo. Project deletion is confirmed; import overwrite replaces by project ID. |
| Development data | No explicit development/production user-data separation or test-profile option. Avoid testing against valuable writing without backup. |
| Migration maintenance | Schema evolution is embedded in repository startup; no migration ledger/downgrade mechanism. Existing integration coverage is focused on notes/import, not every legacy schema permutation. |
| Validation/security | Context isolation is enabled, renderer sandbox is disabled, and IPC sender checks vary by handler. Review these boundaries before adding external content or network features. |
| Dependency stability | Many manifest ranges are `latest`; preserve the lockfile and review upgrades as a coordinated Electron/native-module/editor stack change. |
| Architecture growth | Pinia currently combines state and orchestration; components contain UI layout logic. Keep new persistence/native logic out of components and use dedicated pure mappers/helpers. |
| Native acceptance | Mocked menu/dialog tests cannot prove real spelling, file dialogs, Windows scaling, or installation behavior. Maintain a manual packaged-app check. |

Before starting upgrades, agree on desired changes against [features](features.md), keep changes on the current branch, and update the related docs and tests with the implementation. The original documentation audit changed documentation only; the unreleased update above records subsequent application changes.
