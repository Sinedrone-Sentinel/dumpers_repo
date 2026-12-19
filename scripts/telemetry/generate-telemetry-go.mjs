#!/usr/bin/env node
/**
 * Patch day: read the telemetry schema out of StarCitizen.exe, then regenerate
 * the BP Dumper Go client from it.
 *
 * Usage: npm run telemetry-schema [-- path\to\StarCitizen.exe]
 * Needs Python with grpcio-tools, plus protoc-gen-go and protoc-gen-go-grpc on PATH
 * (or in `go env GOPATH`\bin).
 */
import { execFileSync } from 'child_process'
import { existsSync } from 'fs'
import { dirname, join } from 'path'
import { fileURLToPath } from 'url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const GO_DIR = join(ROOT, 'scripts', 'bp-dumper-go')
const PROTO_DIR = join(GO_DIR, 'internal', 'telemetry', 'proto')
const GO_MODULE = 'github.com/Sinedrone-Sentinel/dumpers_repo/scripts/bp-dumper-go'
const exe = process.argv[2]
  ?? 'C:\\Program Files\\Roberts Space Industries\\StarCitizen\\LIVE\\Bin64\\StarCitizen.exe'

if (!existsSync(exe)) {
  console.error(`StarCitizen.exe not found: ${exe}`)
  process.exit(1)
}

const python = process.platform === 'win32' ? 'python' : 'python3'
const run = (cmd, args, opts = {}) => execFileSync(cmd, args, { stdio: 'inherit', cwd: ROOT, ...opts })

run(python, [join('scripts', 'telemetry', 'extract_schema.py'), exe, PROTO_DIR])

const gopath = execFileSync('go', ['env', 'GOPATH'], { encoding: 'utf8' }).trim()
const sep = process.platform === 'win32' ? ';' : ':'
const env = { ...process.env, PATH: `${join(gopath, 'bin')}${sep}${process.env.PATH}` }

run(python, [
  '-m', 'grpc_tools.protoc',
  `-I${PROTO_DIR}`,
  `--go_out=${GO_DIR}`, `--go_opt=module=${GO_MODULE}`,
  `--go-grpc_out=${GO_DIR}`, `--go-grpc_opt=module=${GO_MODULE}`,
  'sc/game/telemetry/v1/types.proto',
  'sc/game/telemetry/v1/api.proto',
], { env })

console.log('Telemetry Go client regenerated in scripts/bp-dumper-go/internal/telemetry/telemetrypb')
