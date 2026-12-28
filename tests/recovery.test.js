import test from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import { once } from 'node:events'
import net from 'node:net'
import { DatabaseSync } from 'node:sqlite'
import { places } from '../src/town.js'
import { animate } from '../presentation.js'

async function server(t) {
  fs.mkdirSync('data', { recursive: true })
  const dir = fs.mkdtempSync('data/check-')
  const db = dir + '/town.sqlite'
  const probe = net.createServer()
  probe.listen(0, '127.0.0.1')
  await once(probe, 'listening')
  const port = probe.address().port
  await new Promise((r) => probe.close(r))
  const base = 'http://127.0.0.1:' + port
  let proc
  async function start() {
    proc = spawn(process.execPath, ['server.js'], {
      env: { ...process.env, MOHALLA_DB: db, PORT: port, HOST: '127.0.0.1' },
      stdio: ['ignore', 'pipe', 'inherit'],
    })
    await once(proc.stdout, 'data')
  }
  async function stop() {
    if (proc?.exitCode === null && proc?.signalCode === null) {
      proc.kill()
      await once(proc, 'exit')
    }
  }
  t.after(async () => {
    await stop()
    fs.rmSync(dir, { recursive: true, force: true })
  })
  await start()
  async function api(path = 'world', data, status = 200) {
    const response = await fetch(
      base + '/api/' + path,
      data
        ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) }
        : undefined
    )
    const result = await response.json()
    assert.equal(response.status, status, JSON.stringify(result.error))
    return result
  }
  async function restart(seconds = 0) {
    await stop()
    const checkpoint = new DatabaseSync(db)
    const control = JSON.parse(
      checkpoint.prepare("SELECT value FROM meta WHERE key='living_world'").get().value
    )
    control.stamp -= seconds
    checkpoint.prepare("UPDATE meta SET value=? WHERE key='living_world'").run(JSON.stringify(control))
    checkpoint.close()
    await start()
    return api()
  }
  return { api, base, restart, dir }
}
test('Autopilot maps actual roles, properties and cents, including a week of wages and rent', async (t) => {
  const { api, base } = await server(t)
  const html = await (await fetch(base)).text()
  const embedded = JSON.parse(
    html.match(/<script id="town-state" type="application\/json">(.+?)<\/script>/)[1]
  )
  assert.equal(embedded.day, 1)
  const w = await api('speed', { speed: 0 })
  assert.equal(w.mode, 'autopilot')
  assert.equal(w.people.length, 20)
  assert.equal(new Set(w.people.map((p) => p.key)).size, 20)
  assert.equal(w.properties.length, 34)
  assert.equal(w.prices.length, 6)
  assert.equal(w.people[0].role, 'Teacher')
  assert.ok(w.prices.every((p) => w.people[p.id].key === p.seller_role_key))
  assert.ok(
    w.people.every(
      (p) => p.decision && p.dwelling && w.properties.find((d) => d.id === p.dwelling.id).at === p.home
    )
  )
  for (let clock = 0; clock < 1440; clock += 10) {
    for (const p of animate(w, clock).people) {
      assert.ok(places[p.at])
      if (p.trip) assert.ok(places[p.trip.to] && p.trip.length > 0)
    }
  }
  const delta = await api('world?since=' + w.revision)
  assert.ok(!delta.events && delta.poses.length === 20)
  const chat = await api('talk', { id: 0, message: 'How much cash do you have?' })
  assert.match(chat.provider, /Local/)
  assert.match(chat.text, /\$/)
  await api('speed', { speed: 800 }, 400)
  await api('mode', { mode: 'grok' }, 400)
  await api('ai', { mode: 'deepseek' }, 400)
  let current = w
  for (let i = 2; i <= 7; i++) {
    current = await api('next', { day: i - 1 })
    assert.equal(current.day, i)
    assert.equal(current.history.length, i)
    assert.equal(current.money.ok, true)
    for (const p of current.people) {
      const balance = current.ledger.reduce(
        (n, l) => n + (l.to === p.id ? l.cents : 0) - (l.from === p.id ? l.cents : 0),
        0
      )
      assert.equal(p.cash, balance)
    }
  }
  assert(current.history[0].income > 0 && current.history[0].rent > 0)
  assert(current.ledger.some((l) => l.reason === 'gift'))
  await api('next', { day: 6 }, 400)
})
test('Stub uses the graph, saves memory and applies all four engine events', async (t) => {
  const { api, restart, dir } = await server(t)
  const initial = await api('speed', { speed: 0 })
  await api('mode', { mode: 'stub' })
  let w = await api('next', { day: 1 })
  assert.equal(w.history[0].mode, 'stub')
  assert.equal(w.people[0].decision.source, 'Stub')
  assert(w.people[0].decision.note)
  assert(fs.readFileSync(dir + '/agent_calls.jsonl', 'utf8').includes('"kind": "llm_call"'))
  const checkpoint = new DatabaseSync(dir + '/town.sqlite', { readOnly: true })
  const notes = JSON.parse(checkpoint.prepare("SELECT value FROM meta WHERE key='memory'").get().value)
  assert.equal(notes.teacher[0].day, 2)
  checkpoint.close()
  const shock = await api('influence', { kind: 'price_shock' })
  const wholesale = (o) => o.prices.find((x) => x.item === 'food_grocery').wholesale_cents
  assert.equal(wholesale(shock), wholesale(initial) * 1.5)
  const job = await api('influence', { kind: 'unemployment', target: 'teacher' })
  assert.equal(job.people[0].job_status, 'locked_out')
  await api('influence', { kind: 'unemployment', target: 'pensioner' }, 400)
  const disease = await api('influence', { kind: 'outbreak', target: 'nurse' })
  assert(disease.people[12].is_ill)
  const quake = await api('influence', { kind: 'earthquake' })
  assert(quake.people[0].dwelling.condition_points < w.people[0].dwelling.condition_points)
  const restored = await restart(8 * 3600)
  assert.deepEqual(restored, quake)
  assert.equal(restored.events.filter((e) => e.kind === 'news').length, 4)
  const next = await api('next', { day: w.day })
  assert.equal(next.day, 3)
  assert.equal(next.mode, 'stub')
  assert.equal(next.money.ok, true)
})
test('Overnight catch-up, terminal pause, archive and reproducible replay', async (t) => {
  const { api, restart, dir } = await server(t)
  const initial = await api()
  const resumed = await restart(8 * 3600)
  assert.equal(resumed.day, 17)
  assert.equal(resumed.history.length, 17)
  const ended = await restart(24 * 3600)
  assert(ended.ending)
  assert.equal(ended.speed, 0)
  assert.equal(ended.day, 21)
  await api('next', {}, 400)
  const replay = await api('reset', { run: ended.run, mode: 'autopilot', seed: 1 })
  assert.equal(replay.day, 1)
  assert.deepEqual(replay.ledger, initial.ledger)
  assert.notEqual(replay.run, ended.run)
  assert(fs.existsSync(dir + '/archive/' + ended.run + '.sqlite'))
  await api('reset', { run: ended.run, seed: 2 }, 400)
})
