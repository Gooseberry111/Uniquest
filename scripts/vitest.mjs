/**
 * Runs Vitest with a normalised working directory.
 *
 * On Windows, VS Code terminals report the drive letter in lowercase
 * ("c:\..."), while Node resolves modules with an uppercase drive ("C:\...").
 * Vitest then loads two copies of itself and every test file fails with
 * "Vitest failed to find the current suite". Spawning Vitest from the
 * uppercase path avoids this. On other platforms this is a no-op wrapper.
 *
 * Usage: node scripts/vitest.mjs [vitest args...]
 */
import { spawnSync } from 'node:child_process'
import { join } from 'node:path'

let cwd = process.cwd()
if (process.platform === 'win32' && /^[a-z]:/.test(cwd)) {
  cwd = cwd.charAt(0).toUpperCase() + cwd.slice(1)
}

const vitestBin = join(cwd, 'node_modules', 'vitest', 'vitest.mjs')

const result = spawnSync(process.execPath, [vitestBin, ...process.argv.slice(2)], {
  cwd,
  stdio: 'inherit',
})
process.exit(result.status ?? 1)
