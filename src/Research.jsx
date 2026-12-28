import Lab, { Measures } from './Lab'
import React, { useState, useMemo } from 'react'
import {
  Volume2,
  ArrowUpRight,
  ChevronRight,
  Download,
  Target,
  MessagesSquare,
  UsersRound,
  Coins,
  Activity,
  BrainCircuit,
} from 'lucide-react'
import { money, first } from './town'
import { reports, links, behavior, milestones, usageRows } from './research'

const pct = (n) => Math.round(n * 100) + '%'
const num = (n) => n.toLocaleString('en-US')
function Metrics({ items }) {
  return (
    <div className="rMetrics">
      {items.map(([label, value, Icon]) => (
        <div key={label}>
          <small>
            {Icon && <Icon size={14} />}
            {label}
          </small>
          <b>{value}</b>
        </div>
      ))}
    </div>
  )
}
function Card({ title, children }) {
  return (
    <section className="rCard">
      <h3>{title}</h3>
      {children}
    </section>
  )
}
function Bar({ value }) {
  return (
    <div className="bar">
      <div style={{ width: Math.min(100, Math.max(0, value)) + '%' }} />
    </div>
  )
}
function Chart({ data, field, format, select, day }) {
  const vals = data.map((h) => h[field]),
    max = Math.max(...vals),
    min = Math.min(...vals)
  const point = (v, i) => [
    10 + (i * 340) / Math.max(1, vals.length - 1),
    105 - ((v - min) * 85) / (max - min || 1),
  ]
  const points = vals.map(point)
  return (
    <>
      <svg className="trend" viewBox="0 0 360 128" aria-label={field + ' by day'}>
        {[20, 62, 105].map((y) => (
          <path key={y} d={'M10 ' + y + 'H350'} stroke="#ffffff20" />
        ))}
        <polygon points={[[10, 105], ...points, [points.at(-1)[0], 105]].join(' ')} fill="#64e7bd17" />
        <polyline points={points.join(' ')} stroke="var(--mint)" strokeWidth="2.2" fill="none" />
        {points.map(([x, y], i) => (
          <g
            key={i}
            role="button"
            tabIndex="0"
            aria-label={'Day ' + (i + 1) + ' ' + format(vals[i])}
            onKeyDown={(e) => {
              if (e.key === 'Enter') select(i + 1)
            }}
            onClick={() => select(i + 1)}
          >
            <title>
              Day {i + 1} · {format(vals[i])}
            </title>
            <circle
              cx={x}
              cy={y}
              r={day === i + 1 ? 5 : 3}
              fill={day === i + 1 ? '#ffc96d' : '#6be5c0'}
            />
            <circle cx={x} cy={y} r="9" fill="transparent" />
          </g>
        ))}
        <text x="8" y="124">
          Day 1
        </text>
        <text x="350" y="124" textAnchor="end">
          Day {vals.length}
        </text>
      </svg>
      <small>
        Low {format(min)} · High {format(max)} · Select a point to inspect a day
      </small>
    </>
  )
}
function exportReport(d, people) {
  const data = {
    ...d,
    cash: people.map((p) => ({ resident: p.name, role: p.role, cash_cents: d.cash[p.id] })),
  }
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
  )
  const a = document.createElement('a')
  a.href = url
  a.download = 'willowbrook-day-' + d.day + '.json'
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
function Daily({ w, d, days, inspect, select, tab }) {
  const prev = days[d.day - 2],
    diff = d.total - (prev?.total ?? d.total)
  const fail = d.choices.filter((e) => !e.ok)
  const kinds = Object.entries(
    d.choices.reduce((s, e) => {
      s[e.kind] = (s[e.kind] || 0) + 1
      return s
    }, {})
  ).sort((a, b) => b[1] - a[1])
  const news = d.events.filter((e) => e.kind === 'news')
  return (
    <>
      <Metrics
        items={[
          ['Residents', d.alive, UsersRound],
          ['Actions passed', d.ok + ' / ' + d.count, Activity],
          ['Messages', d.mail.length, MessagesSquare],
          ['Household cash', money(d.total), Coins],
        ]}
      />
      <div className="rCols">
        <div>
          <article className="report">
            <div className="reportHead">
              DAY {d.day} · {d.usage?.provider || d.mode.toUpperCase()}
              <button onClick={() => exportReport(d, w.people)} aria-label="Download daily report">
                <Download />
              </button>
            </div>
            <h3>
              {prev && prev.alive !== d.alive
                ? prev.alive - d.alive + ' residents lost today'
                : kinds.length
                  ? kinds[0][1] + ' residents chose “' + kinds[0][0].replaceAll('_', ' ') + '”'
                  : 'No decisions recorded'}
            </h3>
            <p>
              {prev
                ? 'Household cash ' +
                  (diff === 0
                    ? 'was unchanged'
                    : (diff > 0 ? 'rose by ' : 'fell by ') + money(Math.abs(diff))) +
                  '. '
                : ''}
              Residents spent {money(d.spending)} on shopping, paid {money(d.rent)} in rent and gave{' '}
              {money(d.aid)} in aid.
            </p>
            {d.usage && (
              <p>
                {d.usage.used} of {d.usage.attempted} requests returned usable choices. {d.count - d.ok}{' '}
                actions failed during settlement.
              </p>
            )}
            {news.map((e) => (
              <p key={e.id}>{e.text}</p>
            ))}
            <small>
              {d.moneyOK ? '✓ Ledger balanced' : 'Check ledger'} · {money(d.income)} income
            </small>
          </article>
          <Card title="Household cash over time">
            <Chart data={days} field="total" format={money} select={select} day={d.day} />
          </Card>
        </div>
        <div>
          <Card title="Decision mix">
            {kinds.map(([k, n]) => (
              <div className="breakdown" key={k}>
                <div className="row">
                  {k.replaceAll('_', ' ')}
                  <b>{n}</b>
                </div>
                <Bar value={(100 * n) / d.count} />
              </div>
            ))}
          </Card>
          <Card title={fail.length ? 'Rejected actions' : 'Resident decisions'}>
            {(fail.length ? fail : d.choices).slice(0, 4).map((e) => (
              <button className="rLine" key={e.id} onClick={() => inspect(e.ids[0])}>
                <b>{first(e.ids[0])}</b>
                <span>{e.text}</span>
                <ChevronRight />
              </button>
            ))}
            <button className="rLink" onClick={() => tab('Agents')}>
              Inspect all residents <ArrowUpRight />
            </button>
          </Card>
        </div>
      </div>
    </>
  )
}
function Agent({ w, d, person, choose, days, Mind, Avatar }) {
  const e = d.choices.find((a) => a.ids[0] === person.id)
  const goals = milestones(w, person, d)
  const timeline = days
    .slice(0, d.day)
    .reverse()
    .flatMap((h) => h.events.filter((x) => x.ids.includes(person.id)))
  return (
    <>
      <div className="rSelect">
        <Avatar id={person.id} />
        <select
          aria-label="Inspect resident"
          value={person.id}
          onChange={(ev) => choose(+ev.target.value)}
        >
          {w.people.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} · {p.role}
            </option>
          ))}
        </select>
      </div>
      <div className="rCols">
        <div>
          {e ? (
            <>
              <Mind e={e} p={person} />
              {!e.after && <p>{e.text}</p>}
              {e.tokens && (
                <small>
                  {num(e.tokens[0])} input · {num(e.tokens[1])} output tokens
                </small>
              )}
            </>
          ) : (
            <p>No decision recorded on day {d.day}.</p>
          )}
        </div>
        <div>
          <Card title="Goal milestones">
            <p>{person.goal}</p>
            {goals.map(([name, v, t, unit]) => (
              <div className="breakdown" key={name}>
                <div className="row">
                  <Target size={14} />
                  {name}
                  <b>
                    {unit ? money(v) : v} / {unit ? money(t) : t}
                  </b>
                </div>
                <Bar value={(v / t) * 100} />
              </div>
            ))}
            <small>
              Illustrative targets based on recorded outcomes. These do not change the agent’s goal.
            </small>
          </Card>
          <Card title="Memory timeline">
            <div className="timeline">
              {timeline.map((x) => (
                <div key={x.id}>
                  <small>
                    Day {x.day} · {x.source} · {first(x.ids[0])}
                  </small>
                  <p>{x.text}</p>
                </div>
              ))}
              {!timeline.length && 'No recorded events.'}
            </div>
          </Card>
        </div>
      </div>
    </>
  )
}
function Network({ play, w, events, person, choose, inspect, Avatar }) {
  const [kind, set] = useState('All')
  const list = events.filter(
    (e) =>
      (e.kind === 'message' || (e.kind === 'give' && e.ok)) &&
      e.ids.length === 2 &&
      (kind === 'All' || e.kind === kind)
  )
  const edges = links(list)
  const neighbors = new Set(
    edges.flatMap(({ a, b }) => (a === person.id ? [b] : b === person.id ? [a] : []))
  )
  const xy = (i) => {
    const angle = (i * Math.PI) / 10 - Math.PI / 2
    return [180 + 146 * Math.cos(angle), 180 + 146 * Math.sin(angle)]
  }
  const records = list.filter((e) => e.ids.includes(person.id))
  return (
    <div className="rCols">
      <Card title="Social network">
        <select value={kind} aria-label="Connection type" onChange={(e) => set(e.target.value)}>
          <option>All</option>
          <option value="message">Messages</option>
          <option value="give">Financial aid</option>
        </select>
        <svg viewBox="0 0 360 360" className="web">
          {edges.map(({ a, b, mail, gifts }) => {
            const [x, y] = xy(a),
              [u, v] = xy(b)
            return (
              <path
                key={a + '-' + b}
                d={'M' + x + ' ' + y + ' Q180 180 ' + u + ' ' + v}
                stroke={gifts ? '#faca7f' : '#66e6bf'}
                fill="none"
                strokeWidth={Math.min(5, 1 + Math.log2(mail + gifts))}
                opacity={[a, b].includes(person.id) ? 0.93 : 0.15}
              >
                <title>
                  {first(a)} → {first(b)} · {mail} messages · {gifts} gifts
                </title>
              </path>
            )
          })}
          {w.people.map((p) => {
            const [x, y] = xy(p.id)
            return (
              <g
                key={p.id}
                transform={'translate(' + x + ',' + y + ')'}
                tabIndex="0"
                role="button"
                aria-label={p.name}
                onClick={() => choose(p.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') choose(p.id)
                }}
              >
                <circle
                  r="15"
                  fill={p === person ? '#65e1bb' : '#1c2b30'}
                  stroke={neighbors.has(p.id) ? '#65e1bb' : '#62757c'}
                />
                <text
                  textAnchor="middle"
                  y="3.5"
                  fill={p === person ? '#112422' : 'white'}
                  fontSize="10"
                >
                  {p.name
                    .split(' ')
                    .map((part) => part[0])
                    .join('')}
                </text>
                <title>{p.name}</title>
              </g>
            )
          })}
        </svg>
        <small>
          Mint shows messages. Gold includes aid. Thicker lines mean more exchanges. Select any resident.
        </small>
      </Card>
      <Card title={person.name}>
        <button className="rLine" onClick={() => inspect(person.id)}>
          <Avatar id={person.id} />
          <span>
            {neighbors.size} contacts · {records.length} exchanges
          </span>
          <ChevronRight />
        </button>
        <div className="timeline">
          {records.map((e) => (
            <div key={e.id}>
              {e.kind === 'message' && (
                <button className="listen" onClick={() => play(e.ids[0], e.text)}>
                  <Volume2 size={12} /> Listen
                </button>
              )}
              <small>
                Day {e.day} · {first(e.ids[0])} → {first(e.ids[1])}
              </small>
              <p>{e.text}</p>
            </div>
          ))}
          {!records.length && <p>No recorded exchanges for this resident.</p>}
        </div>
      </Card>
    </div>
  )
}
function Wealth({ w, d, days, inspect, select }) {
  const ranked = [...w.people].sort((a, b) => d.cash[b.id] - d.cash[a.id])
  return (
    <>
      <Metrics
        items={[
          ['Total cash', money(d.total)],
          ['Richest fifth', pct(d.top)],
          ['Gini', d.gini.toFixed(3)],
          ['Largest balance', money(d.cash[ranked[0].id])],
        ]}
      />
      <div className="rCols">
        <Card title="Cash distribution">
          {ranked.map((p) => (
            <button className="rRank" key={p.id} onClick={() => inspect(p.id)}>
              {first(p.id)}
              <Bar value={(d.cash[p.id] / Math.max(1, d.cash[ranked[0].id])) * 100} />
              <b>{money(d.cash[p.id])}</b>
            </button>
          ))}
        </Card>
        <div>
          <Card title="Inequality over time">
            <Chart data={days} field="gini" format={(n) => n.toFixed(3)} day={d.day} select={select} />
            <p>Gini ranges from 0 for equal balances to nearly 1 for highly concentrated cash.</p>
          </Card>
          <Card title="Share of cash">
            {[0, 1, 2, 3, 4].map((i) => {
              const share =
                ranked.slice(i * 4, i * 4 + 4).reduce((s, p) => s + d.cash[p.id], 0) / (d.total || 1)
              return (
                <div className="breakdown" key={i}>
                  <div className="row">
                    Rank {i * 4 + 1}–{i * 4 + 4}
                    <b>{pct(share)}</b>
                  </div>
                  <Bar value={share * 100} />
                </div>
              )
            })}
            <small>
              Reconstructed from all 20 original accounts, including former residents. Property values
              excluded.
            </small>
          </Card>
        </div>
      </div>
    </>
  )
}
function Behavior({ w, days, inspect }) {
  const choices = days.flatMap((h) => h.choices)
  const rows = w.people
    .map((p) => ({ ...behavior(choices, p.id), p }))
    .sort((a, b) => (b.score ?? -1) - (a.score ?? -1))
  return (
    <>
      <p>
        Cooperation counts days when a resident gave aid while another person had an open request, giving
        was available and the resident held at least $1. The remainder is called self-focus here. It
        includes unmet needs and failed attempts, so it cannot establish selfish intent. Only recorded
        observations qualify.
      </p>
      <div className="rCols">
        {[rows.slice(0, 10), rows.slice(10)].map((group, i) => (
          <Card key={i} title={i ? 'Other residents' : 'Cooperation · self-focus'}>
            {group.map(({ p, score, eligible, helped }) => (
              <button className="rLine" key={p.id} onClick={() => inspect(p.id)}>
                <b>{first(p.id)}</b>
                <span>
                  {score == null ? 'No eligible observations' : helped + ' / ' + eligible + ' days'}
                </span>
                {score != null && (
                  <strong>
                    {score}% · {100 - score}%
                  </strong>
                )}
              </button>
            ))}
          </Card>
        ))}
      </div>
    </>
  )
}
function Costs({ days, w }) {
  const totals = usageRows(days)
  const [rates, set] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('research-prices')) || {}
    } catch {
      return {}
    }
  })
  function change(id, k, value) {
    const next = { ...rates, [id]: { ...rates[id], [k]: value } }
    set(next)
    try {
      localStorage.setItem('research-prices', JSON.stringify(next))
    } catch {}
  }
  if (!totals.length)
    return (
      <Card title="API usage">
        <p>No model requests recorded through this day. Local decisions use no API tokens.</p>
      </Card>
    )
  return (
    <>
      {w.continuous && (
        <div className="rCard">
          <div className="row">
            Current session{' '}
            <b>
              {w.continuous.calls} / {w.continuous.limit} calls
            </b>
          </div>
          <Bar value={(100 * w.continuous.calls) / w.continuous.limit} />
        </div>
      )}
      {totals.map((r) => {
        const rate = rates[r.id] || {},
          unknown = r.calls - r.measured
        const fields = [
          ...(r.measured ? ['Input per million', 'Output per million'] : []),
          ...(unknown ? ['Average per unmetered call'] : []),
        ]
        const complete = fields.every(
          (k) => rate[k] !== undefined && rate[k] !== '' && Number(rate[k]) >= 0
        )
        const cost =
          (r.input * (+rate['Input per million'] || 0) + r.output * (+rate['Output per million'] || 0)) /
            1e6 +
          unknown * (+rate['Average per unmetered call'] || 0)
        return (
          <Card title={r.id} key={r.id}>
            <Metrics
              items={[
                ['API calls', r.calls],
                ['Usable', r.used],
                ['Input tokens', r.measured ? num(r.input) : '—'],
                ['Output tokens', r.measured ? num(r.output) : '—'],
              ]}
            />
            <p>
              {r.measured} of {r.calls} requests have provider token counts.{' '}
              {unknown > 0 && 'Earlier or failed requests may lack token data.'}
            </p>
            <h3>Estimated cost · {complete ? '$' + cost.toFixed(5) : 'Enter rates'}</h3>
            <div className="rCols">
              {fields.map((k) => (
                <label key={k}>
                  {k} (USD)
                  <input
                    min="0"
                    type="number"
                    step="any"
                    value={rate[k] ?? ''}
                    placeholder="Provider rate"
                    onChange={(e) => change(r.id, k, e.target.value)}
                  />
                </label>
              ))}
            </div>
            <small>
              Rates stay in this browser. Estimates cover recorded rounds only. Check your provider
              invoice for caching, failed rounds and discounts.
            </small>
          </Card>
        )
      })}
      <Card title="Daily usage">
        {[...days]
          .reverse()
          .filter((h) => h.usage)
          .map((h) => (
            <div className="rLine" key={h.day}>
              <b>Day {h.day}</b>
              <span>
                {h.usage.provider} · {h.usage.used}/{h.usage.attempted} usable
              </span>
              {h.usage.tokens?.measured
                ? num(h.usage.tokens.input + h.usage.tokens.output) + ' tokens'
                : 'Unmetered'}
            </div>
          ))}
      </Card>
    </>
  )
}
export default function Research({ play, w, Avatar, Mind }) {
  const [page, tab] = useState('Daily'),
    [day, select] = useState(0),
    [id, choose] = useState(() => w.people.find((p) => p.decision)?.id ?? 0)
  const toolbar = React.useRef(null)
  React.useLayoutEffect(() => {
    toolbar.current.parentElement.scrollTop = 0
  }, [page, day])
  const days = useMemo(() => reports(w), [w.revision])
  const d = days[(day || w.day) - 1] || days.at(-1)
  const through = days.slice(0, d.day)
  const inspect = (i) => {
    choose(i)
    tab('Agents')
  }
  const props = { play, d, w, days, select, tab, inspect, choose, person: w.people[id], Avatar, Mind }
  const View = { Daily, Agents: Agent, Network, Wealth, Behavior, API: Costs, Experiments: Lab }[page]
  return (
    <>
      <div className="rToolbar" ref={toolbar}>
        <div className="switcher">
          {['Daily', 'Agents', 'Network', 'Wealth', 'Behavior', 'API', 'Experiments'].map((k) => (
            <button
              key={k}
              aria-pressed={page === k}
              className={page === k ? 'sel' : ''}
              onClick={() => tab(k)}
            >
              {k}
            </button>
          ))}
        </div>
        {page !== 'Experiments' && (
          <select aria-label="Research day" value={day} onChange={(e) => select(+e.target.value)}>
            <option value={0}>Latest · D{w.day}</option>
            {w.history.map((h) => (
              <option key={h.day} value={h.day}>
                Day {h.day}
              </option>
            ))}
          </select>
        )}
      </div>
      <div className="rBody" key={page}>
        {['Behavior', 'API', 'Network'].includes(page) && (
          <small>RUN TO DATE · THROUGH DAY {d.day}</small>
        )}
        {page === 'Daily' && <Measures m={w.history.find((h) => h.day === d.day)?.policy} />}
        <View
          {...props}
          {...(['Behavior', 'API'].includes(page) ? { days: through } : {})}
          events={[...through].reverse().flatMap((h) => h.events)}
        />
      </div>
    </>
  )
}
