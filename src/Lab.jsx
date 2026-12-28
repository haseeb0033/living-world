import React, { useState, useEffect } from 'react'
export const policies = {
  calm: 'A · No disasters',
  control: 'Fixed control',
  market: 'B · Free market',
  cooperate: 'C · Cooperation',
  mayor: 'D · AI mayor',
  vote: 'E · Democracy',
  advanced: 'F · Long memory',
  full: '2.0 · Combined',
}
const defaults = {
  autopilot: '',
  stub: '',
  DeepSeek: 'deepseek-v4-flash',
  Grok: 'grok-4.3',
  Groq: 'llama-3.3-70b-versatile',
}
const toggle = (list, x) => (list.includes(x) ? list.filter((y) => y !== x) : [...list, x])
const sum = (arr, fn) => arr.reduce((n, x) => n + fn(x), 0)
function Results({ batch }) {
  const [metric, set] = useState('alive')
  const groups = {}
  for (const r of batch.rows) {
    if (r.error) continue
    const label = policies[r.profile] + ' / ' + r.provider + (r.model ? ' · ' + r.model : '')
    ;(groups[label] ??= []).push(r)
  }
  const scores = Object.entries(groups)
    .map(([label, rows]) => {
      const avg = (fn) => sum(rows, fn) / rows.length
      return {
        label,
        n: rows.length,
        alive: avg((r) => r.daily.at(-1).alive),
        hunger: avg((r) => sum(r.daily, (d) => d.hungry)),
        survival: avg((r) => +!r.ending.includes('collapsed')) * 100,
        gini: avg((r) => r.daily.at(-1).gini),
        aid: avg((r) => sum(r.daily, (d) => d.aid) / 100),
        grants: avg((r) => sum(r.daily, (d) => d.policy.grants) / 100),
        failures: avg((r) => sum(r.daily, (d) => d.failed)),
        shared: avg((r) => sum(r.daily, (d) => d.policy.shared)),
      }
    })
    .sort((a, b) => b[metric] - a[metric])
  return (
    <div className="rCard lab">
      <div className="rLine">
        <strong>
          {batch.status} · {batch.rows.length}/{batch.total} trials
        </strong>
        <a
          className="rLink"
          href={'data:application/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(batch))}
          download={'willowbrook-' + batch.id + '.json'}
        >
          Export JSON ↓
        </a>
        <a
          className="rLink"
          download={'willowbrook-' + batch.id + '.csv'}
          href={
            'data:text/csv;charset=utf-8,' +
            encodeURIComponent(
              [
                'profile,provider,model,seed,day,alive,hungry,cash_cents,gini,aid_cents,grants_cents,shared,failed,attempted,used',
                ...batch.rows.flatMap((r) =>
                  (r.daily || []).map((d) =>
                    [
                      r.profile,
                      r.provider,
                      r.model,
                      r.seed,
                      d.day,
                      d.alive,
                      d.hungry,
                      d.cash,
                      d.gini,
                      d.aid,
                      d.policy.grants,
                      d.policy.shared,
                      d.failed,
                      d.usage?.attempted || 0,
                      d.usage?.used || 0,
                    ].join(',')
                  )
                ),
              ].join('\n')
            )
          }
        >
          CSV ↓
        </a>
      </div>
      {batch.rows
        .filter((r) => r.error)
        .map((r, i) => (
          <p key={i}>
            {r.provider} · {r.error}
          </p>
        ))}
      {scores.length > 0 && (
        <>
          <label>
            Compare averages
            <select value={metric} onChange={(e) => set(e.target.value)}>
              {Object.entries({
                alive: 'Final residents / 20',
                survival: 'Reached horizon (%)',
                hunger: 'Hungry resident-days',
                gini: 'Final cash Gini',
                aid: 'Cash gifts ($)',
                grants: 'Relief grants ($)',
                failures: 'Failed primary actions',
                shared: 'Community packs shared',
              }).map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          {scores.map((s) => (
            <div className="score" key={s.label}>
              <span>
                {s.label} ×{s.n}
              </span>
              <i>
                <b
                  style={{
                    width:
                      (100 * s[metric]) /
                        (metric === 'alive'
                          ? 20
                          : metric === 'survival'
                            ? 100
                            : metric === 'gini'
                              ? 1
                              : Math.max(1, scores[0][metric])) +
                      '%',
                  }}
                />
              </i>
              <strong>{+s[metric].toFixed(3)}</strong>
            </div>
          ))}
          <p>
            Each trial stops at collapse or day {batch.days}. Shorter trials can accumulate fewer hungry
            days. Only completed trials enter averages.
          </p>
          <details>
            <summary>Inspect individual seeds and days</summary>
            {batch.rows
              .filter((r) => r.daily)
              .map((r, i) => (
                <details key={i}>
                  <summary>
                    {policies[r.profile]} · {r.model || r.provider} · Seed {r.seed} · {r.ending}
                  </summary>
                  {r.daily.map((d) => (
                    <details key={d.day}>
                      <summary>
                        D{d.day} · {d.alive} alive · {d.hungry} hungry · ${(d.cash / 100).toFixed(2)} ·{' '}
                        {d.failed} failed actions
                      </summary>
                      <Measures m={d.policy} />
                      <p>{d.events.join(' ')}</p>
                      {d.usage && (
                        <p>
                          {d.usage.used}/{d.usage.attempted} model decisions
                        </p>
                      )}
                    </details>
                  ))}
                </details>
              ))}
          </details>
        </>
      )}
    </div>
  )
}
export function Measures({ m }) {
  if (!m) return null
  const votes = Object.values(m.ballots)
  return (
    <details className="rCard">
      <summary>
        Community board · {m.board.filter((n) => n.fulfilled).length}/{m.board.length} needs met ·{' '}
        {m.steps.length} follow-ups
      </summary>
      <p>
        {votes.length > 0 && votes.filter(Boolean).length + '/' + votes.length + ' voted for relief · '}
        {m.relief ? 'Relief active' : 'No relief'} · ${(m.taxes / 100).toFixed(2)} tax · $
        {(m.grants / 100).toFixed(2)} grants
      </p>
      {m.board.map((n) => (
        <p key={n.agent}>
          {n.agent} · {n.fulfilled ? 'Fed' : 'Waiting'} {n.donor || n.sponsor}
        </p>
      ))}
      {m.steps.map((s, i) => (
        <p key={i}>{s}</p>
      ))}
    </details>
  )
}
export default function Lab() {
  const [profiles, P] = useState(Object.keys(policies)),
    [seeds, S] = useState('1, 2, 3'),
    [days, D] = useState(21),
    [providers, B] = useState(['autopilot']),
    [models, M] = useState(defaults),
    [keys, K] = useState({}),
    [approved, A] = useState(0),
    [batches, set] = useState([]),
    [error, E] = useState(''),
    [selected, select] = useState(0),
    [busy, lock] = useState(false)
  const active = batches[0]?.status === 'Running',
    batch = batches.find((b) => b.id === selected) || batches[0]
  const paid = providers.filter((p) => defaults[p]),
    nums = seeds.split(',').map((n) => (/^\d{1,9}$/.test(n.trim()) ? Number(n) : null)),
    trials = profiles.length * nums.length * providers.length,
    calls = profiles.length * nums.length * paid.length * days * 20
  async function sync(body) {
    if (body) lock(true)
    try {
      const res = await fetch(
        '/api/lab',
        body
          ? {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(body),
            }
          : {}
      )
      const data = await res.json()
      if (data.error) throw Error(data.error)
      set(data.batches)
      E('')
      if (body) {
        select(0)
        A(0)
        K({})
      }
    } catch (e) {
      E(e.message)
    } finally {
      if (body) lock(false)
    }
  }
  useEffect(() => {
    sync()
  }, [])
  useEffect(() => {
    if (active) {
      const t = setInterval(() => sync(), 2200)
      return () => clearInterval(t)
    }
  }, [active])
  return (
    <>
      {batch && (
        <>
          <select aria-label="Saved batch" value={batch.id} onChange={(e) => select(+e.target.value)}>
            {batches.map((b) => (
              <option key={b.id} value={b.id}>
                {new Date(b.id).toLocaleString()} · {b.total} trials · {b.days} days
              </option>
            ))}
          </select>
          <Results batch={batch} />
        </>
      )}
      {active && (
        <button className="secondary" onClick={() => sync({ cancel: batches[0].id })}>
          Stop current batch
        </button>
      )}
      <div className="rCard lab">
        <h3>Experiment lab</h3>
        <p>
          Independent towns · Same shock schedule from day 3 except A. Your live town continues
          separately.
        </p>
        <div className="chips">
          {Object.entries(policies).map(([k, v]) => (
            <button key={k} aria-pressed={profiles.includes(k)} onClick={() => P(toggle(profiles, k))}>
              {v}
            </button>
          ))}
        </div>
        <p>
          Mayor uses crisis rules. Democracy uses resident ballots. Combined adds adaptive prices,
          sharing and extra actions. Only the live town accepts manual disasters.
        </p>
        <div className="rCols">
          <label>
            Seeds
            <input value={seeds} onChange={(e) => S(e.target.value)} />
          </label>
          <label>
            Horizon
            <select value={days} onChange={(e) => D(+e.target.value)}>
              {[7, 14, 18, 21].map((x) => (
                <option key={x} value={x}>
                  {x} days
                </option>
              ))}
            </select>
          </label>
        </div>
        <h3>G · Compare brains</h3>
        <div className="chips">
          {Object.keys(defaults).map((k) => (
            <button
              key={k}
              aria-pressed={providers.includes(k)}
              onClick={() => {
                B(toggle(providers, k))
                A(0)
              }}
            >
              {k}
            </button>
          ))}
        </div>
        {paid.map((p) => (
          <div className="rCols" key={p}>
            <label>
              {p} model
              <input value={models[p]} onChange={(e) => M({ ...models, [p]: e.target.value })} />
            </label>
            <label>
              API key
              <input
                type="password"
                autoComplete="off"
                value={keys[p] || ''}
                onChange={(e) => K({ ...keys, [p]: e.target.value })}
              />
            </label>
          </div>
        ))}
        {calls > 0 && (
          <button className="secondary" onClick={() => A(approved === calls ? 0 : calls)}>
            {approved === calls ? '✓ Authorized' : 'Authorize'} up to {calls.toLocaleString()} billable
            requests
          </button>
        )}
        {error && <p role="alert">{error}</p>}
        <button
          className="primary"
          disabled={busy || active || !trials || (!!calls && calls !== approved)}
          onClick={() =>
            sync({
              profiles,
              seeds: nums,
              days,
              approved,
              brains: providers.map((provider) => ({
                provider,
                model: models[provider],
                key: keys[provider],
              })),
            })
          }
        >
          Run {trials} trials · {calls ? calls + ' calls max' : 'Offline'}
        </button>
      </div>
    </>
  )
}
