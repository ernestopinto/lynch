# Release workflow

When Ernesto asks to "release", "release a new version", or equivalent, execute the local Windows release workflow. This is standing authorization to create the release commit and annotated Git tag and generate the installer.

- Work directly on the current branch. Never switch branches, create branches, or use worktrees.
- Explain the version and scope before changing files. Default to a patch bump; use a requested minor, major, or explicit stable version when supplied.
- Inspect the working tree and review the pending changes. Commit the app changes intended for this release, selecting files explicitly. Never blindly stage everything or include secrets, databases, local configuration, or unrelated work. Ask for scope only if it cannot be determined from the conversation and diff.
- Run `node --test scripts/release.spec.mjs`, then `pnpm release` (or `pnpm release minor`, `pnpm release major`, `pnpm release X.Y.Z`). If the pnpm wrapper has environment problems, use `node scripts/release.mjs` with the same arguments; the script invokes installed tools directly.
- The script requires a clean working tree. It updates package.json, runs application tests, Electron SQLite tests, type checks, production compilation and Windows NSIS packaging. Only after success does it commit the version and create `vX.Y.Z` as a local annotated tag.
- The installer is `dist/releases/X.Y.Z/Lynch-X.Y.Z-Setup.exe`. Verify the reported artifact exists and report the version, tag, and a clickable installer link. State whether installation/launch was actually smoke-tested.
- A failed release is incomplete. Fix the cause and retry the same intended version. Inspect existing artifacts/commits first; do not bump again or overwrite/delete existing tags to hide a failed attempt.
- Never push commits/tags, publish a GitHub release, upload an installer, or configure auto-updates unless separately requested. No scheduled automation is needed; this workflow is triggered by the user's release request.
