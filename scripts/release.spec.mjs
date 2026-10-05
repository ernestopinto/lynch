import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import { nextVersion } from './release.mjs'

test('calculates patch, minor, major and explicit versions', () => {
  assert.equal(nextVersion('0.1.0'), '0.1.1')
  assert.equal(nextVersion('1.9.8', 'minor'), '1.10.0')
  assert.equal(nextVersion('1.9.8', 'major'), '2.0.0')
  assert.equal(nextVersion('1.9.8', '2.3.4'), '2.3.4')
})

test('rejects equal, older, malformed and unsafe versions', () => {
  for (const requested of ['1.2.3', '1.2.2', '0.9.9', '01.2.4', 'next', '1.2.4-beta.1', '99999999999999999.0.0']) {
    assert.throws(() => nextVersion('1.2.3', requested))
  }
})

function fixture(t) {
  const temporaryRoot = resolve(tmpdir())
  const root = mkdtempSync(join(temporaryRoot, 'lynch-release-test-'))
  t.after(() => {
    if (!resolve(root).startsWith(`${temporaryRoot}${sep}lynch-release-test-`)) throw new Error('Unsafe temporary cleanup path.')
    rmSync(root, { recursive: true, force: true })
  })
  const run = (command, args) => spawnSync(command, args, { cwd: root, encoding: 'utf8', windowsHide: true })
  const git = (...args) => {
    const result = run('git', args)
    assert.equal(result.status, 0, result.stderr)
    return result.stdout.trim()
  }
  mkdirSync(join(root, 'scripts'))
  copyFileSync(join(dirname(fileURLToPath(import.meta.url)), 'release.mjs'), join(root, 'scripts/release.mjs'))
  writeFileSync(join(root, 'scripts/test-database.mjs'), '')
  writeFileSync(join(root, 'package.json'), '{\n  "name": "release-fixture",\n  "version": "0.1.0"\n}\n')
  writeFileSync(join(root, '.gitignore'), 'node_modules/\ndist/\n.test-fail\n')
  for (const [name, binary] of [['vitest', 'vitest'], ['vue-tsc', 'vue-tsc'], ['typescript', 'tsc'], ['electron-vite', 'electron-vite'], ['electron-builder', 'electron-builder']]) {
    const directory = join(root, 'node_modules', name)
    mkdirSync(directory, { recursive: true })
    writeFileSync(join(directory, 'package.json'), JSON.stringify({ name, bin: { [binary]: 'cli.cjs' } }))
    // Stub compilation/packaging so these tests exercise release orchestration in an isolated Git repository.
    writeFileSync(join(directory, 'cli.cjs'), `
      const fs = require('node:fs');
      if (fs.existsSync('.test-fail') && fs.readFileSync('.test-fail', 'utf8') === ${JSON.stringify(name)}) process.exit(1);
      if (${JSON.stringify(name)} === 'electron-builder') {
        const version = JSON.parse(fs.readFileSync('package.json', 'utf8')).version;
        const output = process.argv.find(arg => arg.startsWith('--config.directories.output=')).split('=')[1];
        fs.mkdirSync(output, { recursive: true });
        fs.writeFileSync(output + '/Lynch-' + version + '-Setup.exe', 'fixture installer');
      }
    `)
  }
  git('init')
  git('config', 'user.name', 'Release Test')
  git('config', 'user.email', 'release-test@example.invalid')
  git('config', 'commit.gpgsign', 'false')
  git('config', 'tag.gpgsign', 'false')
  git('add', '.')
  git('commit', '-m', 'Fixture')
  return { root, git, release: (...args) => run(process.execPath, ['scripts/release.mjs', ...args]) }
}

test('dry-run makes no changes and refuses dirty trees and duplicate tags', (t) => {
  const { root, git, release } = fixture(t)
  const head = git('rev-parse', 'HEAD')
  assert.equal(release('--dry-run').status, 0)
  assert.equal(git('status', '--porcelain'), '')
  assert.equal(git('rev-parse', 'HEAD'), head)
  writeFileSync(join(root, 'pending.txt'), 'pending')
  assert.match(release('--dry-run').stderr, /working tree must be clean/)
  git('add', 'pending.txt')
  git('commit', '-m', 'Pending change')
  git('tag', 'v0.1.1')
  assert.match(release('--dry-run').stderr, /Tag v0.1.1 already exists/)
})

test('successful release aligns version, commit, annotated tag and installer', { skip: process.platform !== 'win32' }, (t) => {
  const { root, git, release } = fixture(t)
  const branch = git('branch', '--show-current')
  const result = release()
  assert.equal(result.status, 0, result.stderr)
  assert.equal(JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).version, '0.1.1')
  assert.equal(git('log', '-1', '--format=%s'), 'Release v0.1.1')
  assert.equal(git('cat-file', '-t', 'v0.1.1'), 'tag')
  assert.equal(git('rev-parse', 'v0.1.1^{}'), git('rev-parse', 'HEAD'))
  assert.equal(git('branch', '--show-current'), branch)
  assert.equal(git('status', '--porcelain'), '')
  assert.ok(existsSync(join(root, 'dist/releases/0.1.1/Lynch-0.1.1-Setup.exe')))
})

for (const failedTool of ['vitest', 'electron-builder']) {
  test(`failed ${failedTool} restores the version and creates no release commit or tag`, { skip: process.platform !== 'win32' }, (t) => {
    const { root, git, release } = fixture(t)
    const original = readFileSync(join(root, 'package.json'), 'utf8')
    const head = git('rev-parse', 'HEAD')
    writeFileSync(join(root, '.test-fail'), failedTool)
    assert.equal(release().status, 1)
    assert.equal(readFileSync(join(root, 'package.json'), 'utf8'), original)
    assert.equal(git('rev-parse', 'HEAD'), head)
    assert.equal(git('tag', '--list'), '')
    assert.equal(git('status', '--porcelain'), '')
  })
}
