// Offline fallback for clients without a speech engine. Never put user text in a filter.
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { mkdtemp, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
const run = promisify(execFile)
let active = 0
export async function voice({ id, text }) {
  if (
    !Number.isInteger(id) ||
    id < 0 ||
    id > 19 ||
    typeof text !== 'string' ||
    !text.trim() ||
    text.length > 500 ||
    active >= 3
  )
    throw Error('Speech unavailable')
  const folder = await mkdtemp(path.join(tmpdir(), 'willow-'))
  active++
  try {
    const name = [
      'slt',
      'rms',
      'slt',
      'awb',
      'slt',
      'rms',
      'slt',
      'awb',
      'slt',
      'rms',
      'slt',
      'awb',
      'slt',
      'rms',
      'slt',
      'awb',
      'slt',
      'rms',
      'slt',
      'awb',
    ][id]
    await writeFile(path.join(folder, 'message.txt'), text, { mode: 0o600 })
    const { stdout } = await run(
      'ffmpeg',
      [
        '-nostdin',
        '-v',
        'error',
        '-f',
        'lavfi',
        '-i',
        'flite=textfile=message.txt:voice=' + name,
        '-t',
        '38',
        '-f',
        'mp3',
        'pipe:1',
      ],
      { cwd: folder, encoding: 'buffer', timeout: 6000, maxBuffer: 1500000 }
    )
    return stdout
  } finally {
    active--
    await rm(folder, { force: true, recursive: true })
  }
}
