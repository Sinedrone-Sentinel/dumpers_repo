/**
 * Build What's New ticker entries from game-data diffs + spelling corrections.
 * Appends to extracted-data/whats-new-pending.jsonl, then pushes to Supabase
 * (ingest_whats_new_entries). On successful push, wipes the pending file.
 *
 * DB dedupe: same issue_key + same version → skipped (mid-patch re-parse safe).
 * New patch version may re-add the same issue (misspellings across patches OK).
 */
import { execSync } from 'child_process'
import { readFileSync, writeFileSync, existsSync, appendFileSync, unlinkSync, mkdirSync } from 'fs'
import { join } from 'path'
import { createClient } from '@supabase/supabase-js'
import { config as loadDotenv } from 'dotenv'
import { diffGameDataFiles, isNonPlayerFacingRecord, isUnreleasedRecord } from './diffGameData.mjs'
import { getAppliedSpellingCorrections } from './spellingCorrections.mjs'
import {
  buildDisplayNameResolver,
  cleanDisplayLabel,
  describeChangedFields,
  humanizeToken,
  shortVersion,
} from './tickerLanguage.mjs'
import {
  WHATS_COMING_ISSUE_KEY,
  WHATS_COMING_PAGE_NAME,
  WHATS_NEW_ISSUE_KEY,
  WHATS_NEW_PAGE_NAME,
  loadStatNames,
  orderableFlip,
  orderableKeysFromCatalog,
  patchPagePlan,
  renderWhatsNewHtml,
} from './writeWhatsNewPage.mjs'
import aliasData from '../../src/data/mining-ore-aliases.json' with { type: 'json' }

const MAX_SUMMARY_FIELDS = 3

const MISSPELLING_HEADLINES = [
  (n, ver) =>
    `MISSPELLINGS: ${n} CIG typo${n === 1 ? '' : 's'} we had to fix in ${ver} (spellcheck is free, CIG)`,
  (n, ver) =>
    `MISSPELLINGS: ${n} localization oopsie${n === 1 ? '' : 's'} patched by the parser in ${ver}`,
  (n, ver) =>
    `MISSPELLINGS: Fixed ${n} CIG spelling crime${n === 1 ? '' : 's'} in ${ver} — hire a dictionary`,
  (n, ver) =>
    `MISSPELLINGS: ${n} "creative" ore name${n === 1 ? '' : 's'} corrected in ${ver} (Alumium forever)`,
]

function labelOf(specLabel, rec, key, resolve) {
  const label = typeof specLabel === 'function' ? specLabel(rec) : null
  const raw = label && String(label).trim() ? String(label) : key
  // Prefer a real display field, then resolver (entity → name), never a raw key.
  const fromFields = [rec?.displayName, rec?.blueprintName, rec?.title, rec?.displayTitle]
    .map((v) => (v != null ? String(v).trim() : ''))
    .find(Boolean)
  const cleaned = cleanDisplayLabel(fromFields || raw, resolve)
  if (cleaned) return cleaned
  if (resolve?.has?.(key)) return resolve(key)
  return cleanDisplayLabel(raw, resolve) || String(key)
}

/** Item collections whose entries may also be craftable — tag those so members can tell. */
const BLUEPRINT_TAGGED_CATEGORIES = new Set(['FPS Weapons', 'Components', 'Salvage', 'Ordnance'])

function collectBlueprintEntityClasses(diffResult, dataDir) {
  const classes = new Set()
  const add = (rec) => {
    const ec = rec?.entityClass
    if (ec) classes.add(String(ec).toLowerCase())
  }
  const current = dataDir ? readJsonSafe(join(dataDir, 'game-blueprints.json')) : null
  for (const rec of current?.blueprints ?? []) add(rec)
  // Items removed this patch lose their blueprint too; keep those entity classes.
  for (const col of diffResult.collections) {
    if (col.category !== 'Blueprints') continue
    for (const r of col.removed) add(r.rec)
  }
  return classes
}

function isBlueprintItem(rec, key, blueprintClasses) {
  for (const id of [rec?.entityClass, rec?.name, key]) {
    if (id && blueprintClasses.has(String(id).toLowerCase())) return true
  }
  return false
}

function readJsonSafe(path) {
  if (!existsSync(path)) return null
  try {
    return JSON.parse(readFileSync(path, 'utf8'))
  } catch {
    return null
  }
}

function issueKeyFor(category, action) {
  return `${String(category).toLowerCase().replace(/\s+/g, '_')}:${action}`
}

function pendingPath(projectRoot) {
  return join(projectRoot, 'extracted-data', 'whats-new-pending.jsonl')
}

/**
 * Misspellings ticker = curated CIG/game-localization typos from mining-ore-aliases.json
 * (plus any exact corrections applied during this parse).
 * Excludes legacyAliasKeys (StarStrings/MrKraken short forms like Heph).
 * No fuzzy matching. BP Dumper / client OCR never feed this.
 */
function buildMisspellingsEntry(version, detectedAt) {
  const legacy = new Set(aliasData.legacyAliasKeys ?? [])
  const byKey = new Map()

  for (const [from, to] of Object.entries(aliasData.aliases ?? {})) {
    if (legacy.has(from) || !from || from === to) continue
    byKey.set(`${from}\0${to}`, {
      key: from,
      label: `"${from}" → "${to}"`,
      summary: 'Ore / game localization',
    })
  }

  for (const c of getAppliedSpellingCorrections()) {
    if (legacy.has(c.from)) continue
    byKey.set(`${c.from}\0${c.to}`, {
      key: c.from,
      label: `"${c.from}" → "${c.to}"`,
      summary: c.context || 'Ore / game localization',
    })
  }

  const items = [...byKey.values()]
  if (!items.length) return null

  const n = items.length
  const pick = MISSPELLING_HEADLINES[n % MISSPELLING_HEADLINES.length]
  return {
    issueKey: issueKeyFor('Misspellings', 'corrected'),
    version,
    category: 'Misspellings',
    action: 'corrected',
    headline: pick(n, shortVersion(version)),
    detectedAt,
    items: items.sort((a, b) => a.label.localeCompare(b.label)),
  }
}

/**
 * Player-facing added / changed / removed rows. NFR and non-player records are dropped.
 * This is the body of the What's New page. It does not emit a ticker line per category.
 */
export function collectPlayerFacingChanges(diffResult, options = {}) {
  const resolve = options.resolve ?? buildDisplayNameResolver({ dataDir: options.dataDir })

  /** @type {Map<string, { category: string, action: string, items: object[] }>} */
  const buckets = new Map()

  const ensure = (category, action) => {
    const id = `${category}::${action}`
    if (!buckets.has(id)) buckets.set(id, { category, action, items: [] })
    return buckets.get(id)
  }

  const blueprintClasses =
    options.blueprintEntityClasses ?? collectBlueprintEntityClasses(diffResult, options.dataDir)

  for (const col of diffResult.collections) {
    const labelFn = col.label
    const tagBlueprints = BLUEPRINT_TAGGED_CATEGORIES.has(col.category)
    const itemLabel = (rec, key) => {
      const label = labelOf(labelFn, rec, key, resolve)
      return tagBlueprints && isBlueprintItem(rec, key, blueprintClasses)
        ? `${label} (Blueprint)`
        : label
    }
    for (const a of col.added) {
      if (isNonPlayerFacingRecord(a.rec, a.key) || isUnreleasedRecord(a.rec)) continue
      const label = itemLabel(a.rec, a.key)
      if (isNonPlayerFacingRecord({ ...a.rec, displayName: label }, a.key)) continue
      ensure(col.category, 'added').items.push({
        key: a.key,
        label,
        summary: null,
      })
    }
    for (const r of col.removed) {
      if (isNonPlayerFacingRecord(r.rec, r.key) || isUnreleasedRecord(r.rec)) continue
      const label = itemLabel(r.rec, r.key)
      if (isNonPlayerFacingRecord({ ...r.rec, displayName: label }, r.key)) continue
      ensure(col.category, 'removed').items.push({
        key: r.key,
        label,
        summary: null,
      })
    }
    for (const c of col.changed) {
      if (isNonPlayerFacingRecord(c.rec, c.key) || isUnreleasedRecord(c.rec)) continue
      // Internal-only churn (localization keys, schema backfill) yields no phrase;
      // drop the item instead of showing members something they cannot act on.
      const summary = describeChangedFields(c.fields, resolve, { maxParts: MAX_SUMMARY_FIELDS })
      if (!summary) continue
      const label = itemLabel(c.rec, c.key)
      if (isNonPlayerFacingRecord({ ...c.rec, displayName: label }, c.key)) continue
      ensure(col.category, 'changed').items.push({
        key: c.key,
        label,
        summary,
      })
    }
  }

  const groups = []
  for (const { category, action, items } of buckets.values()) {
    if (!items.length) continue
    const seen = new Set()
    const unique = []
    for (const item of items) {
      if (seen.has(item.key)) continue
      seen.add(item.key)
      unique.push(item)
    }
    // Collapse quality/tint variants that resolve to the same display name.
    const byLabel = new Map()
    for (const item of unique) {
      const k = String(item.label || '')
        .toLowerCase()
        .replace(/\s*\(blueprint\)\s*$/i, '')
        .trim()
      if (!k || byLabel.has(k)) continue
      byLabel.set(k, item)
    }
    const deduped = [...byLabel.values()].sort((a, b) => a.label.localeCompare(b.label))
    if (!deduped.length) continue
    groups.push({ category, action, items: deduped })
  }

  return groups
}

/** Major LIVE release. Stays until the next LIVE patch deletes it. */
export function buildPatchWhatsNewEntry(version, detectedAt) {
  return {
    issueKey: WHATS_NEW_ISSUE_KEY,
    version,
    category: 'Game',
    action: 'updated',
    kind: 'game',
    headline: `What's New in ${shortVersion(version)}`,
    detectedAt,
    items: [],
    neverExpires: true,
    replaceByIssueKey: true,
    retireIssueKeys: [WHATS_COMING_ISSUE_KEY],
  }
}

/** Any PTU patch. One row, 7 days, timer restarts when the next PTU replaces it. */
export function buildPatchWhatsComingEntry(version, detectedAt) {
  return {
    issueKey: WHATS_COMING_ISSUE_KEY,
    version,
    category: 'Game',
    action: 'updated',
    kind: 'game',
    headline: "What's Coming Soon",
    detectedAt,
    items: [],
    neverExpires: false,
    ttlDaysOverride: 7,
    replaceByIssueKey: true,
    retireIssueKeys: [WHATS_NEW_ISSUE_KEY],
  }
}

export function buildRetireWhatsNewEntry(version) {
  return {
    retireOnly: true,
    issueKey: WHATS_NEW_ISSUE_KEY,
    version,
    retireIssueKeys: [WHATS_NEW_ISSUE_KEY],
  }
}

export function buildWhatsNewEntriesFromDiff(diffResult, options = {}) {
  const version = options.version || options.launcherVersion || 'unknown'
  const detectedAt = options.detectedAt || new Date().toISOString()
  const plan = patchPagePlan(version)
  if (plan === 'retire-new') return [buildRetireWhatsNewEntry(version)]
  const groups = collectPlayerFacingChanges(diffResult, options)
  if (!groups.length && !options.orderableChanged) return []
  if (plan === 'coming') return [buildPatchWhatsComingEntry(version, detectedAt)]
  if (plan === 'new') return [buildPatchWhatsNewEntry(version, detectedAt)]
  return []
}

function readGitJson(projectRoot, gitRef, relPath) {
  try {
    const text = execSync(`git show ${gitRef}:${relPath}`, {
      cwd: projectRoot,
      encoding: 'utf8',
      maxBuffer: 128 * 1024 * 1024,
      stdio: ['ignore', 'pipe', 'ignore'],
    })
    return JSON.parse(text)
  } catch {
    return undefined
  }
}

function readDataJson(dataDir, name) {
  return readJsonSafe(join(dataDir, name))
}

function lostLabelsFor(keys, current, previous) {
  const labels = {}
  const index = new Map()
  for (const doc of [current, previous]) {
    for (const bp of doc?.blueprints ?? []) {
      const key = String(bp?.internalName || '').toLowerCase()
      if (key && !index.has(key)) index.set(key, bp.blueprintName || bp.displayName || '')
    }
  }
  for (const key of keys) {
    const id = String(key).toLowerCase()
    labels[id] = index.get(id) || humanizeToken(id)
  }
  return labels
}

/**
 * Overwrite public/What's New.html from this parse.
 * Returns the ticker entry when the page has player-facing changes, otherwise null.
 */
export function writeWhatsNewPageFile(options = {}) {
  const projectRoot = options.projectRoot
  const dataDir = options.dataDir ?? join(projectRoot, 'src', 'data')
  const gitRef = options.gitRef ?? 'HEAD'
  const version = options.version || 'unknown'
  const groups = options.groups ?? []

  const currentBlueprints = options.blueprints ?? readDataJson(dataDir, 'game-blueprints.json')
  const currentMissions = options.missions ?? readDataJson(dataDir, 'game-blueprint-missions.json')
  const prevBlueprints = options.prevBlueprints !== undefined
    ? options.prevBlueprints
    : readGitJson(projectRoot, gitRef, 'src/data/game-blueprints.json')
  const prevMissions = options.prevMissions !== undefined
    ? options.prevMissions
    : readGitJson(projectRoot, gitRef, 'src/data/game-blueprint-missions.json')

  let became = []
  let lost = []
  const nextKeys = orderableKeysFromCatalog(currentBlueprints, currentMissions)
  if (prevBlueprints !== undefined && prevMissions !== undefined) {
    const flip = orderableFlip(orderableKeysFromCatalog(prevBlueprints, prevMissions), nextKeys)
    became = flip.became
    lost = flip.lost
  }

  const hasChanges = groups.some((group) => group.items?.length) || became.length || lost.length
  if (!hasChanges) return { html: null, entry: null, became, lost }

  const html = renderWhatsNewHtml({
    version: shortVersion(version),
    groups,
    blueprints: currentBlueprints?.blueprints ?? [],
    became,
    lost,
    orderableKeys: nextKeys,
    statNames: options.statNames ?? (projectRoot ? loadStatNames(projectRoot) : new Map()),
    lostLabels: lostLabelsFor(lost, currentBlueprints, prevBlueprints),
  })

  if (projectRoot && options.write !== false) {
    const pageName = options.pageName || WHATS_NEW_PAGE_NAME
    const pagePath = join(projectRoot, 'public', pageName)
    writeFileSync(pagePath, html.replace(/\r\n/g, '\n'), 'utf8')
  }

  const detectedAt = options.detectedAt || new Date().toISOString()
  const entry =
    options.pageName === WHATS_COMING_PAGE_NAME
      ? buildPatchWhatsComingEntry(version, detectedAt)
      : buildPatchWhatsNewEntry(version, detectedAt)

  return {
    html,
    entry,
    became,
    lost,
  }
}

export function readPendingWhatsNew(projectRoot) {
  const path = pendingPath(projectRoot)
  if (!existsSync(path)) return []
  const lines = readFileSync(path, 'utf8').split(/\r?\n/).filter(Boolean)
  const rows = []
  for (const line of lines) {
    try {
      rows.push(JSON.parse(line))
    } catch {
      // skip bad lines
    }
  }
  return rows
}

export function appendPendingWhatsNew(projectRoot, entries) {
  if (!entries?.length) return { path: pendingPath(projectRoot), appended: 0 }
  const dir = join(projectRoot, 'extracted-data')
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true })
  const path = pendingPath(projectRoot)
  const chunk = entries.map((e) => JSON.stringify(e)).join('\n') + '\n'
  appendFileSync(path, chunk, 'utf8')
  return { path, appended: entries.length }
}

export function wipePendingWhatsNew(projectRoot) {
  const path = pendingPath(projectRoot)
  if (existsSync(path)) unlinkSync(path)
}

/**
 * Push pending JSONL (or explicit entries) to Supabase; wipe pending on success.
 */
export async function pushWhatsNewToDatabase(options = {}) {
  const projectRoot = options.projectRoot
  loadDotenv({ path: join(projectRoot, '.env') })

  const url = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !serviceKey) {
    return {
      ok: false,
      skipped: true,
      reason:
        'Missing VITE_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY in .env — pending file kept for retry (npm run push-whats-new)',
    }
  }

  const entries = options.entries ?? readPendingWhatsNew(projectRoot)
  if (!entries.length) {
    return { ok: true, inserted: 0, skipped: 0, empty: true }
  }

  const supabase = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  const { data, error } = await supabase.rpc('ingest_whats_new_entries', {
    p_entries: entries,
  })

  if (error) {
    return { ok: false, error: error.message, pendingKept: true }
  }

  wipePendingWhatsNew(projectRoot)
  return {
    ok: true,
    inserted: data?.inserted ?? 0,
    skipped: data?.skipped ?? 0,
    wiped: true,
  }
}

/**
 * Diff vs git → append pending JSONL → push to DB (wipe on success).
 */
export async function writeWhatsNewDigest(options = {}) {
  const projectRoot = options.projectRoot
  const dataDir = options.dataDir ?? join(projectRoot, 'src', 'data')
  const gitRef = options.gitRef ?? 'HEAD'

  const buildFile = readJsonSafe(join(dataDir, 'game-build-version.json'))
  const version =
    options.version ||
    options.launcherVersion ||
    buildFile?.launcherVersion ||
    buildFile?.version ||
    'unknown'

  const detectedAt = new Date().toISOString()

  const diffResult = diffGameDataFiles({
    projectRoot,
    dataDir,
    gitRef,
    ignoreCosmetic: true,
  })

  const groups = collectPlayerFacingChanges(diffResult, { dataDir })
  const plan = patchPagePlan(version)
  const pageName = plan === 'coming' ? WHATS_COMING_PAGE_NAME : WHATS_NEW_PAGE_NAME
  const page =
    plan === 'new' || plan === 'coming'
      ? writeWhatsNewPageFile({
          projectRoot,
          dataDir,
          gitRef,
          version,
          detectedAt,
          groups,
          pageName,
        })
      : { entry: null }
  const freshEntries =
    plan === 'retire-new'
      ? [buildRetireWhatsNewEntry(version)]
      : page.entry
        ? [page.entry]
        : []

  // Curated CIG/game typos stay with a major What's New only.
  if (plan === 'new' && freshEntries.length > 0) {
    const misspellings = buildMisspellingsEntry(version, detectedAt)
    if (misspellings) freshEntries.push(misspellings)
  }

  const pending = appendPendingWhatsNew(projectRoot, freshEntries)
  let push = { ok: true, skipped: true, empty: true }
  if (freshEntries.length > 0 || readPendingWhatsNew(projectRoot).length > 0) {
    push = await pushWhatsNewToDatabase({ projectRoot })
  }

  return {
    version,
    totals: diffResult.totals,
    entryCount: freshEntries.length,
    pendingPath: pending.path,
    appended: pending.appended,
    push,
  }
}
