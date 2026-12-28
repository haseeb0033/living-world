// World coordinates in meters. Each building faces the square.
export const places = {
  tech: ['Bluebird Labs', 'Factory', -24, -22, 0],
  cafe: ['Morning Brew', 'Café & tea stall', -12, -22, 0],
  bank: ['Willow Bank', 'Bank & rent office', 0, -22, 0],
  hospital: ['St. Willow', 'Hospital & pharmacy', 12, -22, 0],
  h1: ['Poppy House', 'Home', 24, -22, 0],
  market: ['Green Basket', 'Supermarket', -24, -13, 1],
  wood: ['Oak & Co.', 'Hardware & repairs', -24, 0, 1],
  h2: ['Brook Cottage', 'Home', -24, 13, 1],
  brick: ['Ember Works', 'Bakery', 24, -13, 3],
  h3: ['Cedar Lane', 'Home', 24, 0, 3],
  h4: ['Mint House', 'Home', 24, 13, 3],
  h5: ['Marigold House', 'Home', -18, 22, 2],
  h6: ['Bluebell House', 'Home', -6, 22, 2],
  h7: ['Rose House', 'Home', 6, 22, 2],
  h8: ['Sunrise House', 'Home', 18, 22, 2],
  park: ['Willow Park', 'Park', -5, 0],
  square: ['Fountain Square', 'Plaza', 2, 3],
}
export const nodes = {},
  links = {}
function add(key, x, z) {
  nodes[key] = [x, z]
  links[key] ??= []
}
function link(...keys) {
  for (let i = 1; i < keys.length; i++) {
    ;(links[keys[i - 1]] ??= []).push(keys[i])
    ;(links[keys[i]] ??= []).push(keys[i - 1])
  }
}
for (const [k, [, , x, z]] of Object.entries(places)) add(k, x, z)
for (const s of [-1, 1]) {
  for (const x of [-22, -18, -12, -6, 0, 6, 12, 18, 22]) {
    add('outer' + s + x, x, s * 19.5)
    if (x !== -22) link('outer' + s + x, 'outer' + s + (x === -18 ? -22 : x === 22 ? 18 : x - 6))
  }
  for (const z of [-13, -10, 0, 10, 13]) add('side' + s + z, s * 22, z)
  link('outer-1' + s * 22, ...[-13, -10, 0, 10, 13].map((z) => 'side' + s + z), 'outer1' + s * 22)
  for (const x of [-12, 0, 12]) {
    add('inner' + s + x, x, s * 10)
    link('outer' + s + x, 'inner' + s + x)
    if (x !== -12) link('inner' + s + x, 'inner' + s + (x - 12))
    if (x) link('inner' + s + x, 'side' + Math.sign(x) + s * 10)
  }
  add('mid' + s, s * 12, 0)
  link('side' + s + 0, 'mid' + s)
  link('inner-1' + s * 12, 'mid' + s, 'inner1' + s * 12)
  add('north' + s, 3 * s, -3)
  add('south' + s, 3 * s, 3)
}
add('n', 0, -3.4)
add('s', 0, 3.4)
add('w', -3.4, 0)
add('e', 3.4, 0)
link('n', 'north1', 'e', 'south1', 'square', 's', 'south-1', 'w', 'north-1', 'n')
link('inner-10', 'n')
link('inner10', 's')
link('mid-1', 'park', 'w')
link('mid1', 'e')
for (const [k, [, , x, z, r]] of Object.entries(places)) {
  if (r === undefined) continue
  link(k, r % 2 ? 'side' + Math.sign(x) + z : 'outer' + Math.sign(z) + Math.max(-22, Math.min(22, x)))
}
export const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1])
const cache = {}
export function route(start, end) {
  const id = start + ':' + end
  if (cache[id]) return cache[id]
  const d = { [start]: 0 },
    queue = [start],
    prev = {}
  while (queue.length) {
    queue.sort((a, b) => d[b] - d[a])
    const k = queue.pop()
    if (k === end) break
    for (const n of links[k]) {
      const sum = d[k] + distance(nodes[k], nodes[n])
      if (sum < (d[n] ?? Infinity)) {
        prev[n] = k
        d[n] = sum
        queue.push(n)
      }
    }
  }
  let path = [end]
  while (path[0] !== start) path.unshift(prev[path[0]])
  return (cache[id] = path.map((k) => nodes[k]))
}
// Portrait order is stable. Name, Mohalla role key, work site, skin, hair, shirt, style.
export const profiles = [
  ['Maya Chen', 'teacher', 'park', 0, 0, 4, 1],
  ['Theo Brooks', 'tea_stall_owner', 'cafe', 1, 2, 1, 0],
  ['Lily Park', 'student', 'park', 0, 3, 5, 4],
  ['Felix Ortiz', 'factory_worker_1', 'tech', 1, 1, 2, 2],
  ['Ava Patel', 'doctor', 'hospital', 2, 0, 6, 3],
  ['Noah Reed', 'grocery_owner', 'market', 0, 4, 3, 0],
  ['Zoe Ellis', 'accountant', 'bank', 3, 0, 0, 5],
  ['Leo Kim', 'factory_worker_2', 'tech', 0, 0, 5, 0],
  ['Ivy Woods', 'hardware_owner', 'wood', 0, 2, 3, 3],
  ['Jasper King', 'landlord_1', 'bank', 3, 0, 4, 2],
  ['Emilia Costa', 'bakery_owner', 'brick', 1, 1, 0, 4],
  ['Oliver Gray', 'pensioner', 'park', 0, 5, 2, 2],
  ['Hana Ito', 'nurse', 'hospital', 0, 0, 1, 5],
  ['Sam Taylor', 'police_officer', 'square', 1, 2, 2, 0],
  ['Nia James', 'factory_worker_3', 'tech', 3, 1, 5, 5],
  ['Finn Bell', 'day_laborer', 'brick', 0, 3, 4, 0],
  ['Clara Walsh', 'landlord_2', 'bank', 0, 4, 0, 1],
  ['Kai Santos', 'security_guard', 'market', 1, 0, 3, 0],
  ['Ella Grant', 'pharmacist', 'hospital', 3, 0, 4, 4],
  ['Max Laurent', 'domestic_helper', 'h4', 0, 1, 1, 2],
]
export const first = (id) => profiles[id][0].split(' ')[0]
export const label = (k) => places[k][0]
export const day = (t) => 1 + Math.floor(t / 1440)
export const clock = (t, short = false) => {
  const hr = Math.floor(t / 60) % 24
  return (
    (hr % 12 || 12) +
    ':' +
    String(Math.floor(t % 60)).padStart(2, '0') +
    (short ? '' : hr < 12 ? ' AM' : ' PM')
  )
}
export const weekday = (t) => ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][Math.floor(t / 1440) % 7]
const currency = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})
export const money = (cents) => currency.format(cents / 100).replace(/\.00$/, '')
export const goods = {
  food_grocery: 'Groceries',
  food_cooked: 'Cooked meal',
  food_bread: 'Bread',
  cake: 'Cake',
  medicine: 'Medicine',
  repair: 'Repairs',
}
export const itemName = (k) => goods[k] || k.replaceAll('_', ' ')
export const desc = (k) => places[k][1]
export function positionAt(trip, time) {
  let m = Math.max(0, (time - trip.start) / (trip.end - trip.start)) * trip.length
  for (let i = 1; i < trip.path.length; i++) {
    let a = trip.path[i - 1],
      b = trip.path[i],
      l = distance(a, b)
    if (m <= l && l > 0)
      return [a[0] + ((b[0] - a[0]) * m) / l, a[1] + ((b[1] - a[1]) * m) / l, b[0] < a[0] ? -1 : 1]
    m -= l
  }
  return [...trip.path.at(-1), 1]
}

// Stable meeting spots keep people clear of shop windows and benches.
export function spot(at, id) {
  const [x, z] = nodes[at]
  if (at === 'park') return [-4.6 - (id % 7) * 1.12, ((id % 3) - 1) * 0.97]
  if (at === 'square') {
    const ring = [
      [2.26, 3.1],
      [3.26, 1],
      [3.23, -1],
      [2.35, -2.9],
      [-1, -3.46],
      [-2.47, 2.84],
      [-0.75, 3.75],
      [0.67, 3.85],
      [1.32, -3.65],
      [-2.51, -2.74],
    ]
    return ring[id % ring.length].map((v) => v * (1 + Math.floor(id / 10) * 0.22))
  }
  const a = (((id * 7) % 11) - 5) * 0.679
  const dz = 1.38 + (id % 3) * 0.43
  if (at === 'cafe') return [x + ((id % 3) - 1) * 0.66, z + 1.19 + Math.floor((id % 9) / 3) * 0.62]
  if (Math.abs(x) === 24 && Math.abs(z) !== 22) return [x - Math.sign(x) * dz, z + a]
  return [x + a, z - Math.sign(z) * dz]
}
export function walk(from, to, id) {
  const path = route(from, to).map((p) => [...p])
  const stops = [from, to]
  for (let j = 0; j < 2; j++) {
    const i = j ? path.length - 1 : 0
    const p = spot(stops[j], id)
    if (stops[j] === 'square') {
      // Join the closest spoke instead of cutting across the fountain.
      const options = ['n', 'e', 's', 'w']
      const k = options.sort((a, b) => distance(p, nodes[a]) - distance(p, nodes[b]))[0]
      const leg = route(k, stops[1 - j]).map((v) => [...v])
      leg[leg.length - 1] = spot(stops[1 - j], id)
      leg.unshift(p)
      return j ? leg.reverse() : leg
    }
    path[i] = p
  }
  return path
}
