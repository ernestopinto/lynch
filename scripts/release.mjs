import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const require = createRequire(import.meta.url)

export function nextVersion(current, requested = 'patch') {
  const parse = (version) => {
    if (!/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(version)) {
      throw new Error(`Expected a stable version such as 1.2.3; received ${version}`)
    }
    const parts = version.split('.').map(Number)
    if (parts.some((part) => !Number.isSafeInteger(part))) throw new Error('Version number is too large.')
    return parts
  }
  const previous = parse(current)
  const [major, minor, patch] = previous
  const bumps = { patch: `${major}.${minor}.${patch + 1}`, minor: `${major}.${minor + 1}.0`, major: `${major + 1}.0.0` }
  const version = Object.hasOwn(bumps, requested) ? bumps[requested] : requested
  const parts = parse(version)
  const difference = parts.findIndex((part, index) => part !== previous[index])
  if (difference === -1 || parts[difference] < previous[difference]) {
    throw new Error('The release version must be higher than the current version.')
  }
  return version
}

function run(command, args, capture = false) {
  const result = spawnSync(command, args, {
    cwd: root, encoding: 'utf8', windowsHide: true,
    stdio: capture ? ['ignore', 'pipe', 'pipe'] : 'inherit'
  })
  if (result.error) throw result.error
  if (result.status !== 0) throw new Error(`${command} ${args.join(' ')} failed. ${result.stderr ?? ''}`.trim())
  return (result.stdout ?? '').trim()
}

function git(...args) {
  return run('git', args, true)
}

function runTool(packageName, binary, args) {
  const manifestPath = require.resolve(`${packageName}/package.json`)
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'))
  const entry = typeof manifest.bin === 'string' ? manifest.bin : manifest.bin[binary]
  if (!entry) throw new Error(`Missing installed command: ${binary}`)
  run(process.execPath, [join(dirname(manifestPath), entry), ...args])
}

function release() {
  const args = process.argv.slice(2)
  if (args.includes('--help')) {
    process.stdout.write('Usage: pnpm release [patch|minor|major|X.Y.Z] [--dry-run]\nDefault: patch. Builds a Windows NSIS installer, commits the version, and creates a local annotated tag.\n')
    return
  }
  const requested = args.filter((arg) => arg !== '--dry-run')
  if (requested.length > 1) throw new Error('Specify only one version or bump type.')
  const manifestPath = join(root, 'package.json')
  const original = readFileSync(manifestPath, 'utf8')
  const manifest = JSON.parse(original)
  const version = nextVersion(manifest.version, requested[0])
  const tag = `v${version}`
  const branch = git('branch', '--show-current')
  if (!branch) throw new Error('Release from a branch, not a detached HEAD.')
  if (git('status', '--porcelain')) throw new Error('Commit reviewed changes before releasing; the working tree must be clean.')
  if (git('tag', '--list', tag)) throw new Error(`Tag ${tag} already exists.`)
  git('var', 'GIT_AUTHOR_IDENT')
  git('var', 'GIT_COMMITTER_IDENT')
  const output = `dist/releases/${version}`
  const installer = join(root, output, `Lynch-${version}-Setup.exe`)
  if (existsSync(installer)) throw new Error(`Installer already exists: ${installer}. Resolve the previous release attempt before retrying.`)
  process.stdout.write(`Release ${manifest.version} → ${version} on ${branch}\nInstaller: ${installer}\n`)
  if (args.includes('--dry-run')) return
  if (process.platform !== 'win32') throw new Error('Run the Windows release on Windows.')

  const head = git('rev-parse', 'HEAD')
  const updated = original.replace(/("version"\s*:\s*")[^"]+"/, (_match, prefix) => `${prefix}${version}"`)
  let committed = false
  let staged = false
  try {
    // Preserve formatting and avoid changing dependency declarations or lockfiles.
    writeFileSync(manifestPath, updated)
    runTool('vitest', 'vitest', ['run'])
    run(process.execPath, ['scripts/test-database.mjs'])
    runTool('vue-tsc', 'vue-tsc', ['--noEmit', '-p', 'tsconfig.web.json'])
    runTool('typescript', 'tsc', ['--noEmit', '-p', 'tsconfig.node.json'])
    runTool('electron-vite', 'electron-vite', ['build'])
    runTool('electron-builder', 'electron-builder', [
      '--win', 'nsis', '--x64', '--publish', 'never',
      `--config.directories.output=${output}`,
      '--config.artifactName=Lynch-${version}-Setup.${ext}'
    ])
    if (!existsSync(installer) || statSync(installer).size === 0) throw new Error('The expected installer was not generated.')
    if (git('branch', '--show-current') !== branch || git('rev-parse', 'HEAD') !== head) {
      throw new Error('The branch or HEAD changed during the release.')
    }
    if (git('status', '--porcelain') !== 'M package.json') {
      throw new Error('Other files changed during the release. Review them before retrying.')
    }
    if (readFileSync(manifestPath, 'utf8') !== updated) {
      throw new Error('package.json changed unexpectedly during the release.')
    }
    git('add', '--', 'package.json')
    staged = true
    git('commit', '-m', `Release ${tag}`)
    committed = true
    git('tag', '-a', tag, '-m', `Lynch ${version}`)
    process.stdout.write(`Released ${tag}: ${git('rev-parse', 'HEAD')}\nInstaller: ${installer}\nCommit and tag are local; nothing was published.\n`)
  } catch (error) {
    if (!committed && git('rev-parse', 'HEAD') === head) {
      if (readFileSync(manifestPath, 'utf8') === updated) {
        writeFileSync(manifestPath, original)
        if (staged) git('restore', '--staged', '--', 'package.json')
      }
    }
    if (committed) process.stderr.write(`The release commit exists, but tagging failed. Repair tag ${tag} on that commit; do not bump again.\n`)
    process.stderr.write(`Do not distribute artifacts from this failed attempt. Any build output remains in ${output}.\n`)
    throw error
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    release()
  } catch (error) {
    process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`)
    process.exitCode = 1
  }
}
