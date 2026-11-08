# LYNCH-009 — Windows release 0.1.2

**Type:** Release

**Target:** 0.1.2, local Windows NSIS installer on develop

**Status:** Completed — installer built; installation/launch not smoke-tested

## Scope and approach

Package the committed documentation, configurable DOCX exports, formatting/numbering corrections, timestamped filenames and multiline spellchecked titles. Run the existing release script: validate, bump patch version, package Windows installer, create release commit and annotated local tag. Ignore local chat attachments so the clean-tree check does not require committing private screenshots. No remote publication or automatic upload.

## Ordered tasks and acceptance

1. Review branch and working tree; commit this plan and attachment ignore rule.
2. Run `node --test scripts/release.spec.mjs`.
3. Run `node scripts/release.mjs` (installed-tool fallback for the previously problematic pnpm wrapper). It runs application tests, SQLite tests, both type checks, compilation and NSIS packaging.
4. Verify local v0.1.2 tag, package version and nonempty `dist/releases/0.1.2/Lynch-0.1.2-Setup.exe`.
5. Report actual installer/launch smoke-test status and any warnings. Script output and Git tag establish completion; do not mark success on a failed build.

Installer execution and publication are separate from producing the local release artifact. No application data migration is required.

## Release results — 8 November 2026

- Release-script tests: 6 passed after rerunning outside the sandbox, which blocked temporary Git repository creation.
- `node scripts/release.mjs`: succeeded. Application tests 168 passed; Electron SQLite tests 8 passed; both type checks and production compilation passed; Windows x64 NSIS packaging succeeded.
- Package version 0.1.2; local release commit `949c69d`; annotated tag `v0.1.2`.
- Verified nonempty installer at `dist/releases/0.1.2/Lynch-0.1.2-Setup.exe`.
- Installer installation and packaged-app launch were not smoke-tested. Earlier isolated compiled-app QA is documented in the feature tickets.
- No remote commits/tags or release artifacts published by this release workflow. Packaging retains the default Electron icon.
