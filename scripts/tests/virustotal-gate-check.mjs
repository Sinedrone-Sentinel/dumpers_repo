/**
 * VirusTotal release gate: ML and bare verdicts are generic, family names still block.
 */
import assert from 'node:assert/strict'
import path from 'node:path'
import { pathToFileURL, fileURLToPath } from 'node:url'

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '../..')
const { classifyMaliciousResult } = await import(
  pathToFileURL(path.join(root, 'scripts/ci/virustotal-release-gate.mjs')).href
)

// Generic and ML labels that published builds already carry
assert.equal(classifyMaliciousResult('Microsoft', 'Trojan:Win32/Wacatac.B!ml'), 'generic')
assert.equal(classifyMaliciousResult('Trapmine', 'suspicious.low.ml.score'), 'generic')

// Elastic's verdict has no family name
assert.equal(classifyMaliciousResult('Elastic', 'malicious (moderate confidence)'), 'generic')
assert.equal(classifyMaliciousResult('Elastic', 'malicious (high confidence)'), 'generic')
assert.equal(classifyMaliciousResult('Elastic', 'Malicious (Low Confidence)'), 'generic')

// A real family name still blocks, even when it carries a confidence note
assert.equal(classifyMaliciousResult('Elastic', 'Windows.Trojan.Emotet'), 'named')
assert.equal(classifyMaliciousResult('Elastic', 'malicious (moderate confidence) Emotet'), 'named')
assert.equal(classifyMaliciousResult('Kaspersky', 'Trojan-Stealer.Win32.Stealc.a'), 'named')
