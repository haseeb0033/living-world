// Replay transfers rather than estimating past holdings from today's balances.
export function reports(w) {
  const cash = w.people.map(() => 0)
  const transfers = [...w.ledger].reverse()
  let cursor = 0
  return [...w.history].reverse().map((h) => {
    while (cursor < transfers.length && transfers[cursor].day <= h.day) {
      const { from, to, cents } = transfers[cursor++]
      if (from != null) cash[from] -= cents
      if (to != null) cash[to] += cents
    }
    const sorted = [...cash].sort((a, b) => a - b)
    const total = sorted.reduce((a, b) => a + b, 0)
    const n = cash.length
    const gini = total ? sorted.reduce((a, v, i) => a + v * (2 * i + 1 - n), 0) / (n * total) : 0
    const events = w.events.filter((e) => e.day === h.day)
    const choices = events.filter((e) => /^a\d+-/.test(e.id))
    const mail = events.filter((e) => e.kind === 'message')
    return {
      ...h,
      total,
      cash: [...cash],
      gini,
      choices,
      mail,
      events,
      top: total ? sorted.slice(-Math.ceil(n / 5)).reduce((a, b) => a + b, 0) / total : 0,
    }
  })
}
export function links(events) {
  const pairs = new Map()
  for (const e of events) {
    if (!['message', 'give'].includes(e.kind) || e.ok === false || e.ids.length !== 2) continue
    const [a, b] = e.ids
    const k = a + '-' + b
    if (!pairs.has(k)) pairs.set(k, { a, b, mail: 0, gifts: 0 })
    pairs.get(k)[e.kind === 'give' ? 'gifts' : 'mail']++
  }
  return [...pairs.values()]
}
export function behavior(choices, id) {
  const eligible = choices.filter(
    (e) =>
      e.ids[0] === id &&
      e.seen?.open_requests?.some((r) => r.from_agent_id !== e.seen.agent_id) &&
      e.seen.cash_cents >= 100 &&
      e.seen.available_tools?.includes('give')
  )
  const helped = eligible.filter((e) => e.ok && e.kind === 'give').length
  return {
    eligible: eligible.length,
    helped,
    score: eligible.length ? Math.round((100 * helped) / eligible.length) : null,
  }
}
// Concrete milestones for the part of each persona's goal observable in town records.
export function milestones(w, p, d) {
  const ledger = w.ledger.filter((l) => l.day <= d.day)
  const outgoing = ledger.filter((l) => l.from === p.id)
  const incoming = ledger.filter((l) => l.to === p.id)
  const cash = d.cash[p.id]
  const rent = d.choices.find((e) => e.ids[0] === p.id)?.seen?.home?.weekly_rent_cents ?? 1200
  const gifts = outgoing.filter((l) => l.reason === 'gift').length
  const sales = incoming.filter((l) => l.reason.startsWith('buy ')).length
  const earned = incoming.filter((l) => l.reason === 'rent').reduce((a, b) => a + b.cents, 0)
  const paydays = Math.floor(d.day / 7)
  const paid = outgoing.filter((l) => l.reason === 'rent').length
  const k = p.key
  const reserve = ['Keep one week of rent in cash', cash, Math.max(1, rent), 'cash']
  const food = ['Secure a food pack', outgoing.filter((l) => l.reason.startsWith('buy food')).length, 1]
  const help = ['Send financial aid', gifts, 1]
  const safe = [
    'Keep seven days free of recorded theft or violence',
    new Set(
      w.history
        .filter(
          (h) =>
            h.day <= d.day &&
            !w.events.some(
              (e) => e.day === h.day && ['attack', 'theft_attempt', 'kill'].includes(e.kind)
            )
        )
        .map((h) => h.day)
    ).size,
    7,
  ]
  const housing = ['Pay rent on each payday', paid, Math.max(1, paydays)]
  if (k.startsWith('landlord'))
    return [
      ['Collect rent from ten units per payday', earned, 12000 * Math.max(1, paydays), 'cash'],
      ['Receive ten rent payments', incoming.filter((l) => l.reason === 'rent').length, 10],
    ]
  if (p.incomeType === 'business')
    return [
      [
        k === 'pharmacist'
          ? 'Sell medicine'
          : k === 'hardware_owner'
            ? 'Complete a repair'
            : 'Complete ten sales',
        sales,
        ['pharmacist', 'hardware_owner'].includes(k) ? 1 : 10,
      ],
      ['Maintain opening cash', cash, 5000, 'cash'],
    ]
  if (['doctor', 'nurse', 'teacher', 'accountant'].includes(k)) return [help, reserve]
  if (['security_guard', 'police_officer'].includes(k)) return [safe, reserve]
  if (['day_laborer', 'student'].includes(k)) return [food, housing]
  if (['factory_worker_3', 'domestic_helper'].includes(k))
    return [['Save two weeks of rent', cash, rent * 2, 'cash'], food]
  return [reserve, housing]
}
export function usageRows(days) {
  const rows = {}
  for (const { usage: u } of days) {
    if (!u) continue
    const id = u.provider + ' · ' + u.model
    const r = (rows[id] ??= { id, calls: 0, used: 0, measured: 0, input: 0, output: 0 })
    r.calls += u.attempted
    r.used += u.used
    for (const k of ['measured', 'input', 'output']) r[k] += u.tokens?.[k] || 0
  }
  return Object.values(rows)
}
