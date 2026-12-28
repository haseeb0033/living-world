import fs from 'node:fs'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { createInterface } from 'node:readline'
import { python } from './engine.js'

const file = path.resolve(process.env.MOHALLA_DB || 'data/mohalla.sqlite') + '.lab.json'
let job,
  batches = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : []
if (batches[0]?.status === 'Running') batches[0].status = 'Interrupted'
function persist() {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file + '.tmp', JSON.stringify(batches), { mode: 0o600 })
  fs.renameSync(file + '.tmp', file)
}
const unique = (arr, valid, max) =>
  Array.isArray(arr) &&
  arr.length > 0 &&
  arr.length <= max &&
  new Set(arr).size === arr.length &&
  arr.every(valid)
export function lab(d) {
  if (!d) return { batches }
  if (d.cancel) {
    if (job && d.cancel === batches[0].id) {
      batches[0].status = 'Cancelled'
      job.kill()
      job = null
      persist()
    }
    return { batches }
  }
  if (job) return { error: 'A batch is already running.' }
  const { seeds, profiles, brains, days } = d
  if (
    !unique(seeds, (x) => Number.isInteger(x) && x >= 0 && x <= 999999999, 10) ||
    !unique(
      profiles,
      (x) => ['calm', 'control', 'market', 'cooperate', 'mayor', 'vote', 'advanced', 'full'].includes(x),
      8
    ) ||
    !Number.isInteger(days) ||
    days < 1 ||
    days > 21 ||
    !Array.isArray(brains) ||
    !unique(
      brains.map((x) => x?.provider),
      (x) => ['autopilot', 'stub', 'DeepSeek', 'Grok', 'Groq'].includes(x),
      5
    )
  )
    return { error: 'Check selections and use 1–10 distinct numeric seeds.' }
  for (const b of brains)
    if (['autopilot', 'stub'].includes(b.provider)) {
      b.model = ''
      delete b.key
    }
  const paid = brains.filter((b) => !['autopilot', 'stub'].includes(b.provider))
  const calls = paid.length * seeds.length * profiles.length * days * 20
  if (
    calls &&
    (calls !== d.approved ||
      paid.some(
        (b) =>
          typeof b.model !== 'string' ||
          !/^[A-Za-z0-9][A-Za-z0-9._/-]{0,95}$/.test(b.model) ||
          typeof b.key !== 'string' ||
          !b.key.trim()
      ))
  )
    return { error: 'Enter model IDs, keys and confirm the request limit.' }
  const batch = {
    id: Date.now(),
    days,
    total: seeds.length * profiles.length * brains.length,
    calls,
    status: 'Running',
    rows: [],
  }
  batches = [batch, ...batches].slice(0, 6)
  persist()
  const env = { PYTHONHASHSEED: '0', PYTHONUTF8: '1', LANGSMITH_TRACING: 'false' }
  for (const k of ['PATH', 'HOME', 'SystemRoot', 'HTTPS_PROXY', 'SSL_CERT_FILE', 'TEMP', 'TMP'])
    if (process.env[k]) env[k] = process.env[k]
  const proc = (job = spawn(python, ['-u', 'mohalla/lab.py'], {
    env,
    stdio: ['pipe', 'pipe', 'inherit'],
  }))
  const finish = (status) => {
    if (proc === job) {
      batch.status = status
      job = null
      persist()
    }
  }
  proc.on('error', () => finish('Failed'))
  proc.stdin.on('error', () => finish('Failed'))
  proc.on('close', (code) =>
    finish(code ? 'Failed' : batch.rows.some((r) => r.error) ? 'Errors' : 'Complete')
  )
  createInterface({ input: proc.stdout }).on('line', (line) => {
    if (job !== proc) return
    try {
      batch.rows.push(JSON.parse(line))
      persist()
    } catch {
      proc.kill()
      finish('Failed')
    }
  })
  proc.stdin.end(JSON.stringify({ seeds, profiles, brains, days }))
  return { batches }
}
