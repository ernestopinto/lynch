# LYNCH-009 — Windows release 0.1.2

**Type:** Release

**Target:** 0.1.2, local Windows NSIS installer on develop

## Scope and approach

Package the committed documentation, configurable DOCX exports, formatting/numbering corrections, timestamped filenames and multiline spellchecked titles. Run the existing release script: validate, bump patch version, package Windows installer, create release commit and annotated local tag. Ignore local chat attachments so the clean-tree check does not require committing private screenshots. No remote publication or automatic upload.

## Ordered tasks and acceptance

1. Review branch and working tree; commit this plan and attachment ignore rule.
2. Run `node --test scripts/release.spec.mjs`.
3. Run `node scripts/release.mjs` (installed-tool fallback for the previously problematic pnpm wrapper). It runs application tests, SQLite tests, both type checks, compilation and NSIS packaging.
4. Verify local v0.1.2 tag, package version and nonempty `dist/releases/0.1.2/Lynch-0.1.2-Setup.exe`.
5. Report actual installer/launch smoke-test status and any warnings. Script output and Git tag establish completion; do not mark success on a failed build.

Installer execution and publication are separate from producing the local release artifact. No application data migration is required.
