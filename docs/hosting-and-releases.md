# Hosting and releases

## Hosting model

Lynch runs on the user's computer. Development uses an electron-vite renderer server; production loads bundled `out/renderer/index.html` from Electron. SQLite is embedded in the main process. No hosted application backend, remote database, cloud provider, production domain, authentication service, telemetry endpoint, or deployment pipeline was found in the reviewed repository.

The development URL is not a production hosting arrangement. No web-only distribution is implemented. Dependency/build downloads and Electron spellchecker dictionaries can still involve network access; local story storage does not imply that every dependency is network-free.

Packaging is configured in [package.json](../package.json): app ID `pt.ernestopinto.lynch`, product name `Lynch`, compiled files under `out/**/*`, and `better-sqlite3` unpacked from ASAR for its native binary. Windows NSIS is the configured target. The release script explicitly selects Windows x64. macOS/Linux installer support is not established by this configuration.

## Local Windows release

Follow [AGENTS.md](../AGENTS.md). Work on the current branch; do not switch branches or create a worktree. Review pending app changes, select intended files explicitly, and commit them before releasing. Exclude secrets, databases, local configuration, and unrelated work.

Prerequisites: Windows, installed/rebuilt dependencies, Git author/committer configuration, a clean working tree, and a new higher stable version with no conflicting tag or installer. The script does not install dependencies.

```powershell
node --test scripts/release.spec.mjs
pnpm release --dry-run
pnpm release
```

The last command defaults to a patch bump. Instead, choose **one** of `pnpm release minor`, `pnpm release major`, or `pnpm release X.Y.Z` when appropriate. At the documented 0.1.1 baseline, the next default patch would be 0.1.2; this documentation task does not create that release.

Dry-run checks repository/version/artifact conditions without building or changing files. It still requires a clean tree. It does not prove that native dependencies, compilation, packaging, or installation will succeed.

The release script:

1. Resolves the intended version and checks branch, clean status, Git identity, tag, and installer conflicts.
2. Updates only the package version.
3. Runs application tests and Electron SQLite integration tests.
4. Runs renderer and main/preload type checks.
5. Compiles production output and packages Windows x64 NSIS with publishing disabled.
6. Verifies the installer exists and is nonempty, and that branch/HEAD and expected file changes are intact.
7. Commits `Release vX.Y.Z` and creates local annotated tag `vX.Y.Z`.

Output: `dist/releases/X.Y.Z/Lynch-X.Y.Z-Setup.exe`. If the pnpm wrapper fails, run `node scripts/release.mjs` with the same arguments; it calls installed tools directly.

## Failure and distribution

A failed release is incomplete. The script restores its package-version edit before a commit when safe, and retains build output for diagnosis. Inspect that output and existing commits/tags before retrying the same intended version. An existing installer blocks another attempt. Do not bump again or replace/delete a tag to conceal failure. If the commit succeeded but tagging failed, repair the intended tag on that release commit.

Successful packaging does not install or launch Lynch. Smoke-test the installer separately in a disposable Windows profile/VM, including first launch, SQLite health, save/reopen, notes, project import/export, and DOCX output. Report whether this was actually done.

The workflow creates local artifacts, commits, and tags. It does not push, publish a GitHub release, upload the installer, configure auto-updates, or configure a signing certificate. No production distribution host or signing setup is recorded in the repository; arrange those separately if needed.

Source: [scripts/release.mjs](../scripts/release.mjs). Release-script tests use fake build tools in temporary repositories; passing them does not establish that a real installer has been built.
