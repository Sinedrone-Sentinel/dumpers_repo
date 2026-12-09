#!/usr/bin/env node
// CycloneDX 1.5 bill of materials for a Dumper Apps release.
// Modules come from go.mod / go.sum and the Python requirements floor.
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const outPath = resolve(process.argv[2] || 'DumperApps.cdx.json')
const version = process.argv[3] || '0.0.0'
const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..')

function purlEncode(value) {
  return encodeURIComponent(value).replace(/%2F/g, '/')
}

const components = []

const goMod = readFileSync(resolve(root, 'scripts/bp-dumper-go/go.mod'), 'utf8')
const goSum = readFileSync(resolve(root, 'scripts/bp-dumper-go/go.sum'), 'utf8')
const sumVersions = new Map()
for (const line of goSum.split(/\r?\n/)) {
  const parts = line.trim().split(/\s+/)
  if (parts.length < 2) continue
  const mod = parts[0]
  const ver = parts[1].replace(/\/go\.mod$/, '')
  if (!ver.startsWith('v')) continue
  if (!sumVersions.has(mod)) sumVersions.set(mod, ver)
}
const requireBlock = goMod.split('require (')[1]?.split(')')[0] || ''
const single = goMod.match(/^require\s+(\S+)\s+(\S+)/m)
const reqs = []
if (single) reqs.push([single[1], single[2]])
for (const line of requireBlock.split(/\r?\n/)) {
  const m = line.trim().match(/^(\S+)\s+(\S+)/)
  if (m) reqs.push([m[1], m[2]])
}
for (const [name, fallback] of reqs) {
  const ver = sumVersions.get(name) || fallback
  components.push({
    type: 'library',
    name,
    version: ver,
    purl: `pkg:golang/${purlEncode(name)}@${ver}`,
  })
}

const py = readFileSync(resolve(root, 'scripts/bp-dumper-py/requirements.txt'), 'utf8')
for (const line of py.split(/\r?\n/)) {
  const m = line.match(/^([A-Za-z0-9_.-]+)\s*>=\s*([^,\s]+)/)
  if (!m) continue
  components.push({
    type: 'library',
    name: m[1],
    version: m[2],
    purl: `pkg:pypi/${m[1]}@${m[2]}`,
    description: 'Minimum version required by the Python scripts.',
  })
}

const bom = {
  bomFormat: 'CycloneDX',
  specVersion: '1.5',
  version: 1,
  metadata: {
    component: {
      type: 'application',
      name: 'DumperApps',
      version,
    },
  },
  components,
}
writeFileSync(outPath, JSON.stringify(bom, null, 2) + '\n')
console.log(`Wrote ${outPath} (${components.length} components)`)
