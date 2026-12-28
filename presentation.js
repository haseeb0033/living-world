// Map Mohalla's role keys and property IDs onto the existing Willowbrook assets.
// Only the Python engine changes state. The clock and walks illustrate one resolved day.
import { profiles, walk, distance, label, money, itemName, first } from './src/town.js'

const ids = Object.fromEntries(profiles.map(([, key], i) => [key, i]))
const account = (k) =>
  ({ relief: 'Relief fund', source: 'Town treasury', sink: 'Wholesale suppliers', town: 'Town' })[k] ??
  profiles[ids[k]]?.[0] ??
  k
const roles = new RegExp('\\b(' + Object.keys(ids).join('|') + ')\\b', 'g')
const readable = (text) =>
  text
    .replace(roles, (k) => first(ids[k]))
    .replaceAll('the mohalla', 'Willowbrook')
    .replaceAll('; ', '. ')
const pretty = (k) => k.charAt(0).toUpperCase() + k.slice(1).replaceAll('_', ' ')
function site(prop) {
  if (!prop) return null
  if (prop.kind === 'shop') return profiles[ids[prop.tenant]]?.[2]
  if (prop.kind === 'house') return 'h' + (prop.id - 26)
  const block = prop.colony === 'colony_1' ? 0 : 4
  return 'h' + (1 + block + (((prop.id - 1) % 11) % 4))
}
function decision(e, day, mode, people) {
  const i = ids[e.agent],
    other = ids[e.target]
  const p = people[i]
  const at =
    e.type === 'work'
      ? p.job
      : e.type === 'buy' && other != null
        ? people[other].job
        : e.type === 'eat'
          ? p.home
          : 'square'
  let text
  if (!e.ok) text = pretty(e.type) + ' failed. ' + readable(e.message)
  else if (e.type === 'buy' && e.item)
    text =
      'Bought ' +
      (e.item === 'food_cooked' ? 'a cooked meal' : itemName(e.item).toLowerCase()) +
      ' at ' +
      label(at) +
      ' for ' +
      money(e.cents) +
      '.'
  else if (e.type === 'give' && other != null)
    text = 'Gave ' + first(other) + ' ' + (e.cents ? money(e.cents) : itemName(e.item)) + ' in aid.'
  else
    text =
      {
        work: 'Worked an extra shift.',
        eat: 'Ate a stored meal.',
        skip: 'Held off on taking action today.',
        post_request: 'Asked neighbors for help.',
      }[e.type] || readable(e.message)
  return {
    id: 'a' + day + '-' + i,
    day,
    ids: [i, other].filter((n) => n != null),
    type: e.type === 'buy' ? 'money' : ['give', 'post_request'].includes(e.type) ? 'chat' : 'work',
    text,
    at,
    kind: e.type,
    source: e.source || pretty(mode),
    tokens: e.tokens,
    note: e.note,
    seen: e.seen,
    after: e.after,
    priority: e.priority,
    model: e.model,
    ok: e.ok,
  }
}
function journal(raw, people, ledger) {
  const events = []
  for (const report of [...raw.history].reverse()) {
    const { day, mode, actions } = report
    const log = raw.log.filter((row) => row.day === day)
    for (const row of log) {
      // Gifts have a matching action, and rent has a transfer. Keep the richer record.
      if (
        ['aid', 'rent_paid'].includes(row.kind) ||
        (row.kind === 'disaster' && !row.text.startsWith('The earthquake damaged'))
      )
        continue
      const who = [
        ...new Set(
          [ids[row.agent], ...(row.text.match(roles) || []).map((k) => ids[k])].filter((i) => i != null)
        ),
      ]
      const p = people[who[0]]
      const text = readable(row.text)
      const type = row.kind === 'request' ? 'chat' : row.kind === 'job' ? 'work' : 'world'
      events.push({
        id: 'e' + row.id,
        day,
        ids: who,
        title: !who.length ? 'Willowbrook' : undefined,
        at:
          row.kind === 'job'
            ? p?.job
            : row.kind === 'illness'
              ? 'hospital'
              : row.kind === 'request'
                ? 'square'
                : p?.home,
        type,
        kind: row.kind,
        text,
        source: pretty(row.kind),
      })
    }
    for (const l of ledger) {
      if (l.day !== day || !['rent', 'salary', 'pension', 'allowance'].includes(l.reason)) continue
      const rent = l.reason === 'rent'
      events.push({
        id: 't' + l.id,
        day,
        ids: [l.from, l.to].filter((i) => i != null),
        at: 'bank',
        type: 'money',
        kind: l.reason,
        text: rent
          ? 'Paid ' + money(l.cents) + ' in rent to ' + l.payee + '.'
          : 'Received ' + money(l.cents) + ' in ' + l.reason + '.',
        source: 'Ledger',
      })
    }
    for (const a of actions)
      if (a.letter) {
        const from = ids[a.agent],
          to = ids[a.letter.to]
        events.push({
          id: 'msg' + day + '-' + from,
          day,
          ids: [from, to],
          type: 'message',
          kind: 'message',
          text: 'To ' + first(to) + ' · ' + a.letter.text,
          source: a.source,
        })
      }
    const actionEvents = actions.map((a) => decision(a, day, mode, people)).reverse()
    for (const e of actionEvents) {
      if (day === raw.day) people[e.ids[0]].decision = e
      events.push(e)
    }
  }
  return events
}
export function mapTown(raw) {
  const byKey = Object.fromEntries(raw.agents.map((a) => [a.role_key, a]))
  const people = profiles.map(([name, key, job], id) => {
    const agent = byKey[key]
    if (!agent) throw Error('Unknown Mohalla role ' + key)
    const { persona, dwelling } = agent
    return {
      ...agent,
      id,
      key,
      role: agent.name,
      name,
      job,
      home: site(dwelling),
      goal: persona.private_goal,
      alive: agent.status === 'alive',
      cash: agent.cash_cents,
    }
  })
  const ledger = raw.ledger.map((l) => ({
    ...l,
    from: ids[l.payer],
    to: ids[l.payee],
    payer: account(l.payer),
    payee: account(l.payee),
    detail: l.reason.replace(/(buy|wholesale) (.+)/, (_, type, item) => type + ' · ' + itemName(item)),
  }))
  const events = journal(raw, people, ledger)
  const history = raw.history
    .map(({ actions, ...day }) => ({
      ...day,
      count: actions.length,
      ok: actions.filter((a) => a.ok).length,
    }))
    .reverse()
  return {
    run: raw.run,
    continuous: raw.continuous,
    stopped: raw.stopped,
    revision: raw.revision,
    day: raw.day,
    speed: raw.speed,
    minutesPerSecond: raw.minutesPerSecond,
    mode: raw.mode,
    seed: raw.seed,
    profile: raw.profile || 'legacy',
    ending: raw.ending_label,
    maxDays: raw.maxDays,
    alive: raw.alive_count,
    money: raw.money,
    metrics: raw.metrics,
    people,
    events,
    history,
    ledger,
    prices: raw.prices.map((p) => ({
      ...p,
      id: ids[p.seller_role_key],
      at: people[ids[p.seller_role_key]].job,
    })),
    requests: raw.requests.map((r) => ({
      ...r,
      id: people.find((p) => p.agent_id === r.from_agent_id).id,
    })),
    properties: raw.properties.map((p) => ({
      ...p,
      at: site(p),
      ownerId: ids[p.owner],
      tenantId: ids[p.tenant],
    })),
  }
}

function movement(p, minute, day) {
  const home = p.home || 'park'
  if (!p.alive)
    return {
      at: home,
      trip: null,
      action: pretty(p.status) + (p.cause_of_exit ? ' · ' + p.cause_of_exit : ''),
    }
  const shift = (p.id * 17 + day * 7) % 58
  const sick = p.is_ill
  const free = p.job_status === 'locked_out' || p.role_key === 'pensioner'
  const work = sick ? 'hospital' : free ? 'park' : p.job
  const visit = p.decision?.ok && p.decision.kind !== 'skip' && p.decision.at
  const breakSite = (p.id + day) % 2 ? 'park' : 'square'
  const errand = visit && ![home, work].includes(visit) ? visit : breakSite
  const start = 420 + shift
  const noon = 710 + shift
  const stops = [
    [0, home, 'Sleeping'],
    [start - 28, home, 'At home'],
    [start, visit || (p.id % 2 ? 'square' : 'park')],
    [start + 70 + ((p.id * 23) % 95), work],
    [start + 220, sick ? work : breakSite],
    [noon, p.id % 3 ? 'square' : 'park'],
    [noon + 90, work],
    [882 + shift + ((p.id * 37) % 85), sick ? home : errand],
    [1024 + shift, sick ? home : 'square'],
    [1090 + shift, sick ? home : p.id % 2 ? 'park' : 'square'],
    [1190 + shift, home],
    [1320 + shift, home, 'Sleeping'],
  ]
  let at = home,
    action = 'Sleeping'
  for (const [when, to, state] of stops) {
    if (minute < when) break
    if (to !== at) {
      const path = walk(at, to, p.id)
      const length = path.slice(1).reduce((n, point, i) => n + distance(path[i], point), 0)
      const start = (day - 1) * 1440 + when
      const duration = Math.min(65, Math.max(9, length * 0.72))
      if (minute < when + duration)
        return {
          at,
          trip: { to, path, length, start, end: start + duration },
          action: 'Walking to ' + label(to),
        }
    }
    at = to
    action =
      state ||
      (sick && at === 'hospital'
        ? 'At the hospital'
        : at === home && p.home
          ? 'At home'
          : 'At ' + label(at))
  }
  return { at, trip: null, action: !p.home && action === 'Sleeping' ? 'Sheltering in the park' : action }
}
export function animate(w, minute, partial = false) {
  const time = (w.day - 1) * 1440 + Math.floor(minute)
  const poses = w.people.map((p) => movement(p, minute, w.day))
  const clock = { revision: w.revision, time, frac: minute % 1 }
  return partial
    ? { ...clock, poses }
    : { ...w, ...clock, people: w.people.map((p, i) => ({ ...p, ...poses[i] })) }
}

// Local observation Q&A. It never writes to the ledger or asks a model for a reply.
export function talk(w, id, message) {
  const p = w.people[id]
  if (!p?.alive || !Number.isInteger(id) || typeof message !== 'string' || !message.trim())
    throw Error('Choose a living resident and enter a message.')
  const question = message.toLowerCase()
  let text
  if (/food|hungr|eat|meal|inventory/.test(question)) {
    const items = Object.entries(p.inventory)
      .filter(([, n]) => n > 0)
      .map(([k, n]) => n + ' × ' + itemName(k))
    text =
      'I have ' +
      p.food_days_left +
      ' days of food left. ' +
      (items.length ? 'I’m carrying ' + items.join(', ') + '.' : 'I’m not carrying any supplies.')
  } else if (/rent|home|house|live/.test(question))
    text = p.home
      ? 'I live at ' + label(p.home) + '. My weekly rent is ' + money(p.dwelling.weekly_rent_cents) + '.'
      : 'I have no home right now.'
  else if (/money|cash|bank|saving|afford|balance/.test(question))
    text =
      'I have ' +
      money(p.cash) +
      ' in cash. ' +
      (p.job_status === 'locked_out'
        ? 'I’ve lost my job.'
        : 'My weekly rent is ' + money(p.dwelling?.weekly_rent_cents || 0) + '.')
  else if (/feel|health|ill|how are|wellness/.test(question))
    text =
      (p.is_ill ? 'I have ' + p.illness + '. ' : 'I’m not ill. ') +
      'My wellness is ' +
      p.wellness +
      '% and my patience is ' +
      p.patience +
      '%.'
  else if (/goal|dream|want|plan/.test(question)) text = 'My goal is simple. ' + p.goal
  else if (/job|work|role|salary/.test(question))
    text =
      'My role here is ' +
      p.role.toLowerCase() +
      '. ' +
      (p.job_status === 'locked_out'
        ? 'I lost my job.'
        : p.weekly_income_cents
          ? 'My usual weekly income is ' + money(p.weekly_income_cents) + '.'
          : 'I rely on ' + (p.incomeType === 'rent' ? 'rent.' : 'my business.'))
  else if (/today|decision|did|why|remember|happen/.test(question))
    text = p.decision
      ? (p.decision.note ? p.decision.note + ' ' : '') +
        'My day’s record reads “' +
        p.decision.text +
        '”'
      : 'I had no decision to make today.'
  else
    text =
      'I’m ' +
      first(id) +
      ', the ' +
      p.role.toLowerCase() +
      '. Ask me about today, my cash, food, health, home, work or goals.'
  return { text, provider: 'Local · Day ' + w.day }
}
