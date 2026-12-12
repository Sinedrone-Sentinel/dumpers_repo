/**
 * PTU patch day. Writes public/PTU.html and the What's Coming Soon ticker.
 * Does not change src/data or any other site page.
 *
 * Usage: npm run ptu-update
 */
import { spawnSync } from 'child_process'
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { pushWhatsNewToDatabase, readPendingWhatsNew } from './lib/writeWhatsNewDigest.mjs'

const ROOT = join(import.meta.dirname, '..')
const PTU_PATH = 'C:\\Program Files\\Roberts Space Industries\\StarCitizen\\PTU'
const WORK = join(tmpdir(), 'dumpers-ptu-update')
const PAGE = join(ROOT, 'public', 'PTU.html')

function run(cmd, args, cwd) {
  const result = spawnSync(cmd, args, { cwd, stdio: 'inherit', shell: false })
  return result.status ?? 1
}

if (existsSync(WORK)) rmSync(WORK, { recursive: true, force: true })
const added = spawnSync('git', ['worktree', 'add', '--detach', WORK, 'HEAD'], { cwd: ROOT, stdio: 'inherit' })
if (added.status !== 0) process.exit(added.status ?? 1)

const extracted = join(WORK, 'extracted-data')
mkdirSync(extracted, { recursive: true })
const extract = run(
  'powershell',
  [
    '-NoProfile',
    '-ExecutionPolicy',
    'Bypass',
    '-File',
    join(ROOT, 'scripts', 'extract-game-data.ps1'),
    '-StarCitizenPath',
    PTU_PATH,
    '-OutputPath',
    extracted,
  ],
  ROOT,
)
if (extract !== 0) process.exit(extract)

const nodeModules = join(WORK, 'node_modules')
if (!existsSync(nodeModules)) {
  spawnSync('cmd', ['/c', 'mklink', '/J', nodeModules, join(ROOT, 'node_modules')], { stdio: 'inherit' })
}

const parsed = run(process.execPath, [join(WORK, 'scripts', 'parse-extracted-data.mjs')], WORK)
const built = join(WORK, 'public', 'PTU.html')
if (!existsSync(built)) {
  console.error('PTU.html was not written.')
  process.exit(parsed || 1)
}
copyFileSync(built, PAGE)
console.log(`Wrote ${PAGE}`)

const pending = readPendingWhatsNew(WORK)
if (pending.length) {
  const push = await pushWhatsNewToDatabase({ projectRoot: ROOT, entries: pending })
  console.log(push.ok ? `Ticker push inserted ${push.inserted}, skipped ${push.skipped}` : push.reason || push.error)
}

spawnSync('git', ['worktree', 'remove', '--force', WORK], { cwd: ROOT, stdio: 'inherit' })
if (parsed !== 0) {
  console.warn('Parse checks failed after PTU.html was saved. The site catalogs were not changed.')
}
