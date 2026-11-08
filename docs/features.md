# Features and workflows

## Projects

The header provides a project selector, **New**, **Rename**, **Delete**, **Export project**, **Import project**, and **Save**. Project names are trimmed, required, and limited to 120 characters. IDs identify projects; names are not unique identifiers.

- A fresh profile automatically receives “Demo Story”: Main Chain (three events) and Detective Chain (two events).
- New projects created through the UI start empty. Add a chain before adding events.
- The last opened project is remembered in SQLite. If it is unavailable, startup chooses the first available project.
- Deleting a project requires confirmation and removes its chains, events, connectors, and notes. Deleting the final project creates an empty “Untitled Project”. There is no trash or project recovery UI.
- Creating, opening, or importing a project while the current board is dirty offers save, discard, or cancel. Window close has the same protection. A failed save should prevent the pending action from continuing.

Project creation, rename, and deletion are immediate database operations. Board editing is in-memory until **Save**; there is no periodic autosave. The header displays unsaved changes, board warnings, errors, database health, and a saved indicator.

## Story chains and canvas

Create and rename chains in **Story Chains**, select a chain to receive new events, and drag chains to change their output order. Colors are assigned automatically from a palette. Deleting a chain removes all of its events and connectors; the current chain Delete button does not show a confirmation dialog.

On **Event Board**:

1. Select a chain and click **+ Event**. New cards have editable title and text placeholders.
2. Edit the title and description directly on the card.
3. Drag cards to arrange the canvas; drag the bottom-right handle to resize them. Positions and sizes persist when saved. Default size is 240 × 180; minimum is 220 × 150.
4. Use the canvas controls to pan/zoom and fit the diagram. New events are placed near the visible top-left, seeking an unoccupied position when possible.
5. Connect the output handle of one event to the input handle of another. Select a connector to expose **Delete connector**. Each card also has a delete button.

Canvas position does not determine reading order. Chain order and connectors do. Supported connections stay within one chain, with at most one predecessor and successor per event. Manual connection validation rejects missing endpoints, self-links, cycles, branches, merges, and cross-chain links. Warnings also report disconnected events and invalid starts.

**Automatic connections matter:** adding events and loading a board fill missing sequential links in creation order when source/target slots are available. Loading can therefore mark a board dirty. A deliberately deleted connector may return after reopening. This normalization is separate from manual connection validation; test both paths when changing graph behavior.

**Hide/Show Events** toggles descriptions, not the event cards themselves. The preview/sidebar can collapse. These are temporary UI settings, not stored project preferences.

## Text, annotations, and spelling

Event text uses Tiptap/ProseMirror but is intentionally plain text. Formatting, lists, links, and rich HTML paste are disabled. Newlines and plain-text paste are supported; editor undo/redo is available. There is no board-wide undo history.

Right-click a word or selected text to add a note; right-click an existing annotation to edit or delete it. Highlighted text exposes its note on hover. Notes are attached to text ranges, not separate cards. They must be nonempty, no more than 10,000 characters, and have valid non-overlapping ranges. Text edits remap annotations; test deletion, paste, and undo around them carefully.

The native context menu combines note actions, spelling suggestions, add-to-dictionary, undo/redo, clipboard actions, and spelling-language selection. A new profile requests European Portuguese (`pt-PT`) if supported. Language choices are saved locally; at least one selected language is retained. Dictionary availability depends on the Electron session/platform and may require a download.

## Preview and exports

The preview assembles event descriptions by chain and connector order, skipping blank descriptions and showing graph warnings. It updates from the in-memory board without requiring a save.

| Action | Result | Important behavior |
| --- | --- | --- |
| Export .docx | Word document with chain headings and event descriptions | Opens formatting options before Save As. Optional event titles and **Include Notes** are off by default. Notes become italic bracketed inline text, not Word comments. |
| Export Titles .docx | Word document with chain headings and event titles | Opens the same formatting options; always omits descriptions and notes. |
| Export project | Versioned JSON in a `.lynch` file | Includes the current board, notes, layout, IDs, and timestamps. |
| Import project | Validated board saved into local SQLite and opened | An existing project ID requires explicit overwrite confirmation; it does not create a duplicate copy. |

Exports use the current in-memory snapshot, including unsaved edits, and do not clear the dirty flag. Both DOCX modes finish with native save dialogs. Unsupported/malformed project files fail validation; canceling dialogs leaves existing data intact. Board warnings do not disable DOCX export, so inspect the preview first.

### DOCX formatting options

Choose Publisher, Literary competition, Editing/proofreading, Producer treatment/synopsis/profiles, or Current Lynch formatting. The first four use A4 portrait, Times New Roman 12 pt, 2.5 cm margins, left alignment, 1.25 cm first-line body indentation, and 1.5 line spacing without blank paragraphs. Editing also offers double spacing. Current Lynch formatting preserves the earlier Courier New layout.

- **Number pages** is optional and unchecked on every new export. When checked, content pages are numbered consecutively from 1; the title page is never numbered. Changing purpose preserves this choice.
- **Number chains and titles** (titles-only) / **Number chains** (full export) is independently optional and unchecked on every new export. Titles-only produces `1 - Heading`, `1.1 - Title`, `1.2 - Title`, `2 - Heading`, `2.1 - Title`; full export numbers only chain headings. Numbering follows exported order and never changes stored text. Changing purpose preserves this choice.
- Publisher and producer presets start with a title page; it can be disabled. Enter an export title and optional author/pen name. A non-anonymous publisher title page requires an author. Producer exports identify Treatment, Synopsis, or Character profiles on the title page.
- Anonymous export omits author identity in title-page/author metadata fields. It does not remove names already in story text, notes, document title, or the chosen filename. Competition starts anonymous.
- **Start each chain on a new page** treats chains as chapters. It defaults on for full publisher/competition/editing exports, off for outlines and producer/legacy exports.
- Full exports offer **Separate events with `* * *`** and **Include event titles**, both off by default. Notes are also opt-in. Titles-only never includes notes or descriptions.
- Prose presets turn each nonempty source line into a paragraph and omit blank lines; existing standalone `* * *` lines act as scene breaks. Legacy preserves its existing line-break behavior. Source text and project data are never rewritten.

Options reset when reopening the dialog and are not saved in the project. Purpose changes reset preset-controlled options while preserving the entered title/author and page-number choice. The dialog provides recipient guidance; it cannot guarantee compliance with every competition/publisher. PDF and screenplay output remain outside this iteration. See [LYNCH-001](tickets/LYNCH-001-docx-export-formatting-presets.md) for implementation and verification details.

Sources: [project store](../src/renderer/src/stores/project.store.ts), [board store](../src/renderer/src/stores/story-board.store.ts), [workspace](../src/renderer/src/views/WorkspaceView.vue), [editor extensions](../src/renderer/src/editor/event-note.extension.ts), [export services](../src/main/export/), [chain logic](../src/shared/story-chain.logic.ts).
