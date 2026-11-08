# Lynch documentation

Codebase baseline: **0.1.1**, branch **develop**, commit **25de8a3**, reviewed **8 November 2026**. These guides describe the implementation at that baseline; they are not a promised roadmap.

Lynch is a local desktop workspace for developing a story as connected event cards. A project contains ordered story chains; each chain contains events connected into a reading sequence. The app assembles that sequence into a preview and Word exports. Story writing is manual: “Generated Story Preview” means assembling existing text, not AI generation.

## Reading guide

| Guide | What it answers |
| --- | --- |
| [Features and workflows](features.md) | What can I do, and how does the app behave? |
| [Local setup](local-setup.md) | How do I install dependencies, start Lynch, and troubleshoot startup? |
| [Architecture and data](architecture-and-data.md) | What is the stack, where is the code, and where does my work live? |
| [Testing](testing.md) | Which checks exist, and how do I manually test the main workflows? |
| [Hosting and releases](hosting-and-releases.md) | Where does Lynch run, and how is a Windows installer built? |
| [Current status](current-status.md) | What is implemented, verified, absent, or worth investigating before upgrades? |

## Fast start

From the repository root, with Node.js 22+ and pnpm 11.0.7 available:

```powershell
pnpm install --frozen-lockfile
pnpm dev
```

This launches Electron. The renderer depends on Electron's preload API and is not a standalone browser application. On a new profile, Lynch creates and saves a “Demo Story” with two chains and five events. Existing profiles reopen the remembered project.

Use **Save** to persist board changes. Export `.lynch` files for portable project backups; DOCX is a reading/export format, not an editable Lynch backup. See [local setup](local-setup.md) before testing with valuable existing data.

## Feature tickets

- [LYNCH-001 — DOCX export formatting presets](tickets/LYNCH-001-docx-export-formatting-presets.md): implemented and verified on `develop`, not yet released. Includes ordered tasks, acceptance criteria, and test results.

## Maintaining these guides

Update the relevant guide when changing behavior, commands, storage, or packaging. Refresh the baseline and verification record after a deliberate audit. Source links are relative to the repository so they work in a checkout or repository viewer. The root [AGENTS.md](../AGENTS.md) defines the release workflow.
