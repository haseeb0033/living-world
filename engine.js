import fs from 'node:fs'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { createInterface } from 'node:readline'
import { mapTown, animate } from './presentation.js'

const venv = process.platform === 'win32' ? '.venv/Scripts/python.exe' : '.venv/bin/python'
export const python =
  process.env.MOHALLA_PYTHON ||
  (fs.existsSync(venv) ? path.resolve(venv) : process.platform === 'win32' ? 'python' : 'python3')
const database = path.resolve(process.env.MOHALLA_DB || 'data/mohalla.sqlite')
let worker,
  cached,
  pending,
  queue = Promise.resolve()
function start() {
  const proc = spawn(python, ['-u', 'mohalla/bridge.py', database], {
    stdio: ['pipe', 'pipe', 'inherit'],
    env: {
      PATH: process.env.PATH,
      HTTPS_PROXY: process.env.https_proxy || process.env.HTTPS_PROXY,
      NO_PROXY: process.env.no_proxy || process.env.NO_PROXY,
      SSL_CERT_FILE: process.env.SSL_CERT_FILE,
      DEEPSEEK_API_KEY: process.env.DEEPSEEK_API_KEY,
      XAI_API_KEY: process.env.XAI_API_KEY,
      GROQ_API_KEY: process.env.GROQ_API_KEY,
      SystemRoot: process.env.SystemRoot,
      HOME: process.env.HOME,
      PYTHONUTF8: '1',
      PYTHONHASHSEED: '0',
      LANGSMITH_TRACING: 'false',
      LANGCHAIN_TRACING_V2: 'false',
    },
  })
  worker = proc
  const fail = (err) => {
    if (worker !== proc) return
    worker = null
    proc.kill()
    console.error(err)
    pending?.reject(Error('Mohalla is unavailable. Check the local Python installation.'))
  }
  proc.on('error', fail)
  proc.on('exit', (code) => fail('Mohalla exited with code ' + code))
  proc.stdin.on('error', fail)
  createInterface({ input: proc.stdout }).on('line', (line) => {
    if (worker !== proc || !pending) return
    try {
      const data = JSON.parse(line)
      if (data.error) pending.reject(Error(data.error))
      else pending.resolve(data)
    } catch (e) {
      fail(e)
    }
  })
}
async function exchange(command, body, since) {
  if (!worker) start()
  const data = await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      worker?.kill()
      reject(Error('The simulation timed out. Reconnecting…'))
    }, 20000)
    pending = { resolve, reject, timeout }
    worker.stdin.write(JSON.stringify({ command, body, revision: cached?.revision }) + '\n')
  }).finally(() => {
    clearTimeout(pending.timeout)
    pending = null
  })
  if (data.revision !== cached?.revision) cached = mapTown(data)
  return animate(cached, data.minute, since === cached.revision)
}
// The HTTP server can serve assets while a full day runs. Commands have one order
// across tabs, including readbacks, checkpoints and the background clock.
export function command(action = 'world', body = {}, since = null) {
  const result = queue.then(() => exchange(action, body, since))
  queue = result.catch(() => {})
  return result
}
setInterval(() => {
  if (cached && cached.speed && !pending) command().catch(console.error)
}, 2000).unref()
process.on('exit', () => worker?.kill())
