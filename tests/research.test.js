import test from 'node:test'
import assert from 'node:assert/strict'
import { reports, links, behavior, usageRows } from '../src/research.js'
test('Replay gives daily balances without attributing later purchases to earlier days', () => {
  const data = reports({
    people: [{}, {}],
    ledger: [
      { day: 2, from: 0, to: 1, cents: 50 },
      { day: 0, to: 1, cents: 100 },
      { day: 0, to: 0, cents: 100 },
    ],
    history: [{ day: 2 }, { day: 1 }],
    events: [],
  })
  assert.deepEqual(
    data.map((h) => h.cash),
    [
      [100, 100],
      [50, 150],
    ]
  )
  assert.equal(data[1].gini, 0.25)
})
test('Social edges only count messages and completed gifts, and behavior excludes unobserved turns', () => {
  const give = {
    kind: 'give',
    ids: [1, 2],
    ok: true,
    seen: {
      agent_id: 3,
      open_requests: [{ from_agent_id: 7 }],
      available_tools: ['give'],
      cash_cents: 100,
    },
  }
  const events = [give, { ...give, ok: false }, { kind: 'message', ids: [1, 2] }]
  assert.deepEqual(links(events), [{ a: 1, b: 2, mail: 1, gifts: 1 }])
  assert.equal(behavior(events, 1).score, 50)
  assert.equal(behavior(events, 2).score, null)
})
test('Historical model calls without token data remain unmetered', () => {
  const usage = { provider: 'test', model: 'demo', attempted: 20, used: 18 }
  const [r] = usageRows([
    { usage },
    { usage: { ...usage, tokens: { input: 200, output: 30, measured: 18 } } },
  ])
  assert.equal(r.calls, 40)
  assert.equal(r.measured, 18)
  assert.equal(r.output, 30)
})
