import { createRequire } from 'node:module'
import { spawnSync } from 'node:child_process'
import { dirname, join } from 'node:path'

const require = createRequire(import.meta.url)
// Use Electron's Node runtime to match the SQLite binary used by the app.
const result = spawnSync(require('electron'), [
  join(dirname(require.resolve('vitest/package.json')), 'vitest.mjs'), 'run', '--config', 'vitest.database.config.ts'
], { stdio: 'inherit', windowsHide: true, env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' } })
if (result.error) throw result.error
process.exitCode = result.status ?? 1
