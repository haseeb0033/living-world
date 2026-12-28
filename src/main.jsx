import { policies } from './Lab'
import React, { useEffect, useState, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Globe2,
  Box,
  LoaderCircle,
  MapPin,
  ChevronDown,
  ChevronRight,
  ArrowRight,
  Settings,
  Sun,
  Moon,
  Pause,
  Play,
  UsersRound,
  Coins,
  Heart,
  Volume2,
  VolumeX,
  Maximize,
  Minimize,
  Plus,
  Minus,
  Focus,
  Map,
  BookOpen,
  Landmark,
  Building2,
  Trees,
  Coffee,
  ShoppingBasket,
  Hospital,
  House,
  ChartNoAxesCombined,
  Activity,
  MessageCircle,
  Footprints,
  BriefcaseBusiness,
  Sparkles,
  X,
  Check,
  Search,
  Send,
  LocateFixed,
  Eye,
  EyeOff,
  ArrowLeft,
  RotateCw,
  CloudSun,
  CalendarDays,
  HandCoins,
  Smile,
  Utensils,
  BrainCircuit,
  Sunrise,
  WandSparkles,
  Target,
} from 'lucide-react'
import '@fontsource-variable/inter'
import '@fontsource-variable/manrope'
import './style.css'
import './research.css'
import { places, profiles, first, day, clock, money, label, itemName } from './town'
import { soundscape, defaults, rainAt } from './audio'
import Research from './Research'
import LightMap from './LightMap'

const types = {
  move: [Footprints, '#93c5fd', 'Movement'],
  message: [MessageCircle, '#69e2bd', 'Message'],
  chat: [HandCoins, '#69e2bd', 'Aid'],
  money: [Coins, '#efbf64', 'Money'],
  work: [BriefcaseBusiness, '#bcacfd', 'Decision'],
  world: [Sparkles, '#fd9f90', 'Town'],
}
const icons = {
  cafe: Coffee,
  market: ShoppingBasket,
  bank: Landmark,
  hospital: Hospital,
  tech: Building2,
  wood: Building2,
  brick: Building2,
  square: MapPin,
  park: Trees,
}
const tabs = [
  ['Town', Map],
  ['Residents', UsersRound],
  ['Economy', ChartNoAxesCombined],
  ['Journal', BookOpen],
  ['Influence', WandSparkles],
  ['Research', BrainCircuit],
]
const average = (w) =>
  Math.round(w.people.reduce((s, p) => s + (p.alive ? p.wellness : 0), 0) / Math.max(1, w.alive))
const funds = (w) => w.people.reduce((s, p) => s + p.cash, 0)
const nameFor = (k) =>
  ({ cafe: 'Café', market: 'Market', hospital: 'Hospital', bank: 'Bank' })[k] || label(k)
const url = '/api/'
async function request(endpoint, body) {
  const res = await fetch(
    url + endpoint,
    body
      ? {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(25000),
        }
      : { cache: 'no-store', signal: AbortSignal.timeout(22000) }
  )
  const obj = await res.json()
  if (!res.ok) throw Error(obj.error || 'Connection error')
  return obj
}
function Button({ icon: I, label, active, onClick, children, className = '', ...props }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      onClick={onClick}
      className={'btn ' + (active ? 'active ' : '') + className}
      {...props}
    >
      {I && <I />}
      {children}
    </button>
  )
}
function Avatar({ id, size = 40, type }) {
  const Icon = types[type]?.[0]
  return (
    <span className="avatar" style={{ width: size, height: size }}>
      {id == null ? (
        <span className="townAvatar">
          <Globe2 />
        </span>
      ) : (
        <span
          className="face"
          style={{ backgroundPosition: (id % 5) * 25 + '% ' + (Math.floor(id / 5) * 100) / 3 + '%' }}
        />
      )}
      {Icon && (
        <i style={{ background: types[type][1] }}>
          <Icon size={11} strokeWidth={2.6} />
        </i>
      )}
    </span>
  )
}
function Event({ e, nav, quote = false }) {
  const id = e.ids[0]
  return (
    <button className="event" onClick={() => nav('Event', e)}>
      <Avatar id={id} type={e.type} size={38} />
      <div>
        <div className="row">
          <strong>{e.title || profiles[id][0]}</strong>
          <time>{e.live ? 'Now' : 'Day ' + e.day}</time>
        </div>
        <p>{e.text}</p>
        {quote && e.note && <em>“{e.note}”</em>}
      </div>
    </button>
  )
}
function PersonLine({ p, nav, remark }) {
  return (
    <button className="personLine" onClick={() => nav('Profile', p.id)}>
      <Avatar id={p.id} />
      <span>
        <b>{p.name}</b>
        <small>{remark || p.action}</small>
      </span>
      <ChevronRight />
    </button>
  )
}
function Feed({ w, nav, hide, setHide, away, dismiss }) {
  const list = []
  const trips = w.people
    .filter((p) => p.trip)
    .sort((a, b) => b.trip.start - a.trip.start)
    .map((p) => ({
      id: 'trip' + p.id,
      ids: [p.id],
      type: 'move',
      text: p.action + '.',
      source: 'Live map',
      at: p.trip.to,
      live: true,
      day: w.day,
    }))
  const today = w.events.filter((e) => e.day === w.day)
  const urgent = today.filter((e) => ['news', 'illness', 'job', 'evicted', 'hungry'].includes(e.kind))
  const diverse = today.filter(
    (e, i) => today.findIndex((a) => a.kind === e.kind && a.at === e.at) === i
  )
  for (const e of [
    ...urgent.slice(0, 2),
    ...trips.slice(0, 1),
    ...diverse.slice(0, 2),
    ...trips.slice(1, 2),
    ...diverse,
    ...w.events,
  ]) {
    if (!list.some((a) => a.id === e.id || (e.ids.length && a.ids[0] === e.ids[0]))) list.push(e)
    if (list.length === (away || w.ending ? 4 : 5)) break
  }
  if (hide)
    return (
      <button className="glass reopen" onClick={() => setHide(false)}>
        <Activity />
        <span>Live feed</span>
        <span className="dot" />
      </button>
    )
  return (
    <aside className="glass feed">
      <div className="feedHead">
        <Activity className="accent" />
        <h2>Live feed</h2>
        <span className={'live ' + (!w.speed ? 'paused' : '')}>
          <span className="dot" />
          {w.speed ? 'LIVE' : 'PAUSED'}
        </span>
        <Button icon={Minus} label="Collapse feed" onClick={() => setHide(true)} />
      </div>
      {w.ending && (
        <button className="recap" onClick={() => nav('Settings')}>
          <Check />
          <div>
            {w.ending}
            <small>Set up a new run</small>
          </div>
          <ArrowRight />
        </button>
      )}
      {away > 0 && !w.ending && (
        <button
          className="recap"
          onClick={() => {
            dismiss()
            nav('Journal', 'Days')
          }}
        >
          <Sunrise />
          <div>
            While you were away
            <small>
              {away} new daily {away === 1 ? 'report' : 'reports'}
            </small>
          </div>
          <ArrowRight />
        </button>
      )}
      <div className="feedBody">
        {list.map((e) => (
          <Event key={e.id} e={e} nav={nav} quote={e.note && list.find((item) => item.note) === e} />
        ))}
      </div>
      <button className="viewAll" onClick={() => nav('Journal')}>
        View all activity <ArrowRight />
      </button>
    </aside>
  )
}

const modeName = (mode) => (mode === 'llm' ? 'LLM' : mode === 'stub' ? 'Stub' : 'Autopilot')
function Switch({ items, value, select, disabled = false }) {
  return (
    <div className="switcher">
      {items.map((k) => (
        <button
          key={k}
          disabled={disabled}
          aria-pressed={value === k}
          className={value === k ? 'sel' : ''}
          onClick={() => select(k)}
        >
          {k}
        </button>
      ))}
    </div>
  )
}
function Rows({ items }) {
  return (
    <div className="tile">
      {items.map(([k, v]) => (
        <div className="row" key={k}>
          {k}
          <b>{v}</b>
        </div>
      ))}
    </div>
  )
}
const providerModels = {
  DeepSeek: 'deepseek-v4-flash',
  Grok: 'grok-4.3',
  Groq: 'llama-3.3-70b-versatile',
}
function BrainDay({ w, act, nav }) {
  const [provider, pick] = useState('DeepSeek'),
    [model, setModel] = useState(providerModels.DeepSeek),
    [focus, select] = useState(w.people.find((p) => p.alive)?.key),
    [busy, wait] = useState(false)
  const [style, setStyle] = useState('Continuous'),
    [limit, setLimit] = useState('400'),
    [minutes, setMinutes] = useState(5)
  const [issue, setIssue] = useState('')
  const continuous = style === 'Continuous'
  const live = w.continuous
  const field = useRef()
  const usage = w.history[0].usage
  if (w.ending)
    return (
      <div className="tile">
        <small>
          <BrainCircuit />
          LLM brain
        </small>
        <p>Start a new run below, then open Influence to try DeepSeek, Grok or Groq continuously.</p>
      </div>
    )
  if (live)
    return (
      <section className="tile">
        <small>
          <BrainCircuit /> {live.provider} · {w.speed ? 'Continuous' : 'Paused'}
        </small>
        <h3>
          {w.alive} residents · {live.model}
        </h3>
        <p>
          {live.calls} of {live.limit} API calls used. One day takes {live.minutes} min at 1×. The clock
          controls pause and resume decisions.
        </p>
        <div className="bar">
          <div style={{ width: (100 * live.calls) / live.limit + '%' }} />
        </div>
        <p>
          Last round · {usage?.used} model decisions from {usage?.attempted} requests.
        </p>
        {usage?.warning && <p className="warning">{usage.warning}</p>}
        <button className="where" onClick={() => nav('Journal', 'Mail')}>
          <MessageCircle />
          Resident messages
          <ChevronRight />
        </button>
        <button className="secondary" onClick={() => act('stop', {}, 'Continuous mode stopped')}>
          Stop continuous mode
        </button>
      </section>
    )
  const run = async () => {
    wait(true)
    setIssue('')
    const ok = await act(
      continuous ? 'continuous' : 'brain',
      {
        limit: Number(limit),
        minutes,
        run: w.run,
        day: w.day,
        provider,
        focus,
        model: model.trim(),
        key: field.current.value,
      },
      continuous ? 'First round complete' : 'Day complete · Simulation paused',
      setIssue
    )
    if (ok && field.current) field.current.value = ''
    wait(false)
  }
  return (
    <details className="tile">
      <summary>LLM brain · Continuous or one day</summary>
      <Switch items={['Continuous', 'One day']} value={style} select={setStyle} disabled={busy} />
      <p className="muted">
        Send fictional observations, goals and recent decisions to the selected provider. Provider fees
        may apply.
      </p>
      <Switch
        items={Object.keys(providerModels)}
        value={provider}
        disabled={busy}
        select={(k) => {
          pick(k)
          setModel(providerModels[k])
          field.current.value = ''
        }}
      />
      <label>
        Model ID
        <input disabled={busy} value={model} onChange={(e) => setModel(e.target.value)} />
      </label>
      <label>
        API key
        <input
          key={provider}
          ref={field}
          type="password"
          disabled={busy}
          autoComplete="off"
          placeholder="Leave blank for server key"
        />
      </label>
      {continuous ? (
        <>
          <small>Held in server memory until stopped or restarted.</small>
          <label>
            Minutes per day at 1×
            <select disabled={busy} value={minutes} onChange={(e) => setMinutes(Number(e.target.value))}>
              {[1, 5, 30].map((n) => (
                <option key={n} value={n}>
                  {n} min
                </option>
              ))}
            </select>
          </label>
          <label>
            Session call limit ({w.alive}–420)
            <input
              type="number"
              min={w.alive}
              max="420"
              value={limit}
              disabled={busy}
              onChange={(e) => setLimit(e.target.value)}
            />
          </label>
          <p>
            Starts immediately. Up to {w.alive} calls each day while the server runs, even with the tab
            closed. Stops at the limit or the end of this run.
          </p>
        </>
      ) : (
        <>
          {' '}
          <small>Used once. Unselected residents use Autopilot.</small>
          <label>
            Resident
            <select disabled={busy} value={focus} onChange={(e) => select(e.target.value)}>
              {w.people
                .filter((p) => p.alive)
                .map((p) => (
                  <option key={p.id} value={p.key}>
                    {p.name} · {p.role}
                  </option>
                ))}
              <option value="all">All living residents</option>
            </select>
          </label>
        </>
      )}
      <button
        className="primary"
        disabled={
          busy || !model.trim() || (continuous && (Number(limit) < w.alive || Number(limit) > 420))
        }
        onClick={run}
      >
        <BrainCircuit />
        {busy
          ? 'Deciding…'
          : continuous
            ? 'Start continuous · ' + w.alive + ' residents'
            : 'Run day ' +
              (w.day + 1) +
              ' · ' +
              (focus === 'all' ? 'up to ' + w.alive + ' calls' : '1 call')}
      </button>
      {issue && (
        <p role="alert" className="warning">
          {issue}
        </p>
      )}
      <small>If every call fails, the day is rolled back. Individual failures use Autopilot.</small>
      {usage && (
        <>
          <h3>
            {usage.provider} · {usage.used} of {usage.attempted} decisions
          </h3>
          {w.people
            .filter((p) => p.decision?.seen)
            .map((p) => (
              <button key={p.id} className="where" onClick={() => nav('Event', p.decision)}>
                <Avatar id={p.id} size={28} />
                {p.name}
                <small>{p.decision.source}</small>
                <ChevronRight />
              </button>
            ))}
        </>
      )}
    </details>
  )
}
function Mind({ e, p }) {
  const s = e.seen
  return (
    <article className="report">
      <div className="reportHead">
        <span>
          <BrainCircuit />
          Day {e.day}
        </span>
        {e.source}
      </div>
      <h3>{e.priority || e.text}</h3>
      <small>Long-term goal</small>
      <p className="muted">{p.goal}</p>
      {s && (
        <>
          <h3>Morning observations</h3>
          <Rows
            items={[
              ['Cash', money(s.cash_cents)],
              ['Food', s.food_days_left + (s.food_days_left === 1 ? ' day' : ' days')],
              ['Health', s.is_ill ? 'Ill' : s.wellness + '%'],
              ['Weekly rent', money(s.home?.weekly_rent_cents || 0)],
              ['Open requests', s.open_requests.length],
            ]}
          />
          {s.news.map((n, i) => (
            <p className="muted" key={i}>
              {String(n)}
            </p>
          ))}
        </>
      )}
      {e.note && (
        <>
          <h3>Decision summary</h3>
          <p className="muted">{e.note}</p>
        </>
      )}
      {e.after && (
        <>
          <h3>{e.ok ? 'Outcome' : 'Action rejected'}</h3>
          <p className="muted">{e.text}</p>
          <Rows
            items={[
              ['Cash', money(s.cash_cents) + ' → ' + money(e.after.cash)],
              ['Food days', s.food_days_left + ' → ' + e.after.food],
              ['Wellness', s.wellness + ' → ' + e.after.wellness],
            ]}
          />
          <small>{e.model || 'Provider unavailable or invalid response'}</small>
        </>
      )}
    </article>
  )
}
function Mode({ w, act, nav }) {
  return (
    <>
      <BrainDay w={w} act={act} nav={nav} />
      {w.stopped && <p className="muted">{w.stopped}</p>}
      {!w.continuous && (
        <>
          <h3>Local decisions</h3>
          <Switch
            items={['Autopilot', 'Stub']}
            value={modeName(w.mode)}
            disabled={!!w.ending}
            select={(k) => act('mode', { mode: k.toLowerCase() }, k + ' selected for the next day')}
          />
          <p className="muted">
            {w.mode === 'autopilot'
              ? 'Residents look after food first, then choose between shopping, asking for help, giving money and waiting. The seed controls their choices.'
              : 'Residents follow local rules. They check food and cash, ask for help when short, and consider their generosity before giving aid.'}
          </p>
        </>
      )}{' '}
    </>
  )
}
const AudioControls = React.createContext(null)
function SoundPanel() {
  const { options, change, sound, audio, play, w } = React.useContext(AudioControls)
  return (
    <>
      <h3>Town sound</h3>
      <button className="where" onClick={audio}>
        {sound ? <Volume2 /> : <VolumeX />}
        {sound ? 'Mute town' : 'Enable town sound'}
      </button>
      <Switch
        items={['Auto', 'Clear', 'Rain']}
        value={options.weather}
        select={(weather) => change({ weather })}
      />
      <small>Auto follows the town clock. Clear days bring birds, nights bring crickets.</small>
      {['ambient', 'voice'].map((k) => (
        <label key={k}>
          {k === 'ambient' ? 'Ambience' : 'Resident voices'} · {Math.round(options[k] * 100)}%
          <input
            type="range"
            min="0"
            max="1"
            step=".01"
            value={options[k]}
            onChange={(e) => change({ [k]: +e.target.value })}
          />
        </label>
      ))}
      {['birds', 'read'].map((k) => (
        <label className="row" key={k}>
          {k === 'birds' ? 'Birds and crickets' : 'Read new resident messages'}
          <input
            type="checkbox"
            checked={options[k]}
            onChange={(e) => change({ [k]: e.target.checked })}
          />
        </label>
      ))}
      <button
        className="secondary"
        onClick={() => {
          const mail = w.events.find((e) => e.kind === 'message')
          play(mail?.ids[0] ?? 0, mail?.text || w.people[0].goal)
        }}
      >
        Preview voice
      </button>
    </>
  )
}
function Rain() {
  const ref = useRef()
  useEffect(() => {
    const el = ref.current,
      c = el.getContext('2d')
    const drops = Array.from({ length: 220 }, () => [Math.random(), Math.random(), 0.5 + Math.random()])
    let frame,
      last = 0
    function tick(t) {
      frame = requestAnimationFrame(tick)
      if (t - last < 32) return
      last = t
      if (el.width !== innerWidth || el.height !== innerHeight) {
        el.width = innerWidth
        el.height = innerHeight
      }
      c.clearRect(0, 0, el.width, el.height)
      c.beginPath()
      for (const [a, b, v] of drops) {
        const x = (a * el.width + t * 0.11 * v) % el.width,
          y = (b * el.height + t * 0.62 * v) % el.height
        c.moveTo(x, y)
        c.lineTo(x + 2 * v, y + 12 * v)
      }
      c.strokeStyle = 'rgba(203,225,246,.4)'
      c.stroke()
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [])
  return <canvas className="rainfall" ref={ref} />
}
function SettingsPanel({ w, act, nav }) {
  const [seed, change] = useState(String(w.seed))
  const [profile, choosePolicy] = useState('full')
  const [confirm, ask] = useState(false)
  const [mode, set] = useState(modeName(w.mode))
  return (
    <>
      <Mode w={w} act={act} nav={nav} />
      <div className="tile info">
        <BrainCircuit /> Mohalla · {w.continuous?.provider || modeName(w.mode)}
      </div>
      <SoundPanel />
      <h3>Simulation clock</h3>
      <p className="muted">
        Local days take 30 minutes at 1×. Mohalla resolves decisions once a day. The map animates daily
        routines and visits between decisions. Wages and rent settle every seventh day.
      </p>
      <Rows
        items={[
          ['Current run', 'Day ' + w.day + ' of ' + w.maxDays],
          ['Today’s decisions', modeName(w.history[0].mode)],
          ['Seed', w.seed],
          ['Policy', policies[w.profile] || 'Original'],
        ]}
      />
      {w.ending && <h3>{w.ending}</h3>}
      {!confirm ? (
        <button
          className="secondary"
          onClick={() => {
            set(modeName(w.mode))
            ask(true)
          }}
        >
          <RotateCw />
          Start new run
        </button>
      ) : (
        <>
          <p className="muted">
            The current run will be archived on the server. Reuse its seed to compare the two modes or
            choose a different number.
          </p>
          <label>
            Policy
            <select value={profile} onChange={(e) => choosePolicy(e.target.value)}>
              {Object.entries(policies).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
          <label>
            New run seed
            <input
              type="number"
              min="0"
              max="999999999"
              value={seed}
              onChange={(e) => change(e.target.value)}
            />
          </label>
          <Switch items={['Autopilot', 'Stub']} value={mode} select={set} />
          <div className="two">
            <button className="secondary" onClick={() => ask(false)}>
              Cancel
            </button>
            <button
              className="primary"
              disabled={!/^\d{1,9}$/.test(seed)}
              onClick={() =>
                act(
                  'reset',
                  { profile, seed: Number(seed), mode: mode.toLowerCase(), run: w.run },
                  'New run started'
                )
              }
            >
              Start day 1
            </button>
          </div>
        </>
      )}
      <h3>Camera controls</h3>
      <p className="muted">
        Drag to pan. Scroll or pinch to zoom. Right-drag or Shift-drag to orbit in 3D. Press Space to
        pause or resume and Esc to close a panel.
      </p>
    </>
  )
}
function Meter({ icon: I, label, value, color, text }) {
  return (
    <div className="meter">
      <I style={{ color }} />
      {label}
      <div>
        <span style={{ width: Math.min(100, Math.max(0, value)) + '%', background: color }} />
      </div>
      <b>{text ?? Math.round(value) + '%'}</b>
    </div>
  )
}
function Resident({ w, id, nav, follow }) {
  const sounds = React.useContext(AudioControls)
  const p = w.people[id],
    [tab, set] = useState('Overview'),
    [messages, change] = useState([]),
    [pending, wait] = useState(false)
  const msg = useRef(null)
  useEffect(() => {
    if (tab === 'Chat') msg.current?.scrollIntoView({ block: 'nearest' })
  }, [tab, messages, pending])
  async function send(e) {
    e.preventDefault()
    const field = e.target.elements.message
    if (pending || !field.value.trim()) return
    const message = field.value.trim()
    field.value = ''
    change((prev) => [...prev, { me: true, text: message }])
    wait(true)
    try {
      const reply = await request('talk', { id, message })
      change((prev) => [...prev, reply])
      if (sounds.sound && sounds.options.read) sounds.play(id, reply.text)
    } catch (e) {
      change((prev) => [...prev, { text: e.message }])
    } finally {
      wait(false)
    }
  }
  const inventory = Object.entries(p.inventory).filter(([, n]) => n)
  const memories = w.events.filter((e) => e.ids.includes(id))
  return (
    <>
      <div className="profile">
        <Avatar id={id} size={62} />
        <span>
          <h2>{p.name}</h2>
          <p>
            {p.role} ·{' '}
            {p.alive
              ? p.illness || (p.job_status === 'locked_out' ? 'Out of work' : 'Healthy')
              : p.action}
          </p>
        </span>
      </div>
      {p.alive && (
        <>
          <button className="where" onClick={() => nav('Location', p.trip?.to || p.at)}>
            <MapPin />
            {p.action}
            <ChevronRight />
          </button>
          <div className="two">
            <button className="primary" onClick={() => follow(id)}>
              <LocateFixed />
              Follow
            </button>
            <button className="secondary" onClick={() => set('Chat')}>
              <MessageCircle />
              Talk
            </button>
          </div>
        </>
      )}
      <Switch
        items={['Overview', 'Mind', 'Memories', 'Persona', ...(p.alive ? ['Chat'] : [])]}
        value={tab}
        select={set}
      />
      {tab === 'Mind' && (
        <>
          <p className="muted">
            Recorded choices and public summaries. Use Influence → LLM brain to see morning observations
            and results.
          </p>
          {w.events
            .filter((e) => e.ids[0] === id && e.id.startsWith('a'))
            .map((e) => (
              <Mind key={e.id} p={p} e={e} />
            ))}
        </>
      )}
      {tab === 'Overview' && (
        <>
          <div className="tile goal">
            <small>
              <Target />
              Life goal
            </small>
            {p.goal}
          </div>
          <Meter icon={Heart} label="Wellness" value={p.wellness} color="#65e1bb" />
          <Meter icon={Smile} label="Patience" value={p.patience} color="#e8c66f" />
          <Meter
            icon={Utensils}
            label="Food"
            value={(p.food_days_left / 9) * 100}
            text={p.food_days_left + ' d'}
            color="#fc9a78"
          />
          {p.decision && (
            <button className="tile action" onClick={() => nav('Event', p.decision)}>
              <BrainCircuit />
              <div>
                <b>
                  Day {w.day} · {p.decision.source}
                </b>
                <p>{p.decision.text}</p>
              </div>
              <ChevronRight />
            </button>
          )}
          <Rows
            items={[
              ['Cash', money(p.cash)],
              ['Income source', p.incomeType],
              ...(p.weekly_income_cents ? [['Usual weekly income', money(p.weekly_income_cents)]] : []),
              ...(p.job_status === 'locked_out' ? [['Job lockout', 'Through day ' + p.lockout]] : []),
              ['Weekly rent', p.dwelling ? money(p.dwelling.weekly_rent_cents) : 'No home'],
              ['Properties owned', p.properties_owned],
            ]}
          />
          <h3>Inventory</h3>
          {inventory.length ? (
            <Rows items={inventory.map(([k, n]) => [itemName(k), n])} />
          ) : (
            <p className="muted">No items in inventory.</p>
          )}
          {p.home && (
            <button className="where" onClick={() => nav('Location', p.home)}>
              <House />
              {label(p.home)}
              <small>
                Unit {p.dwelling.id} · {Math.round(p.dwelling.condition_points)}%
              </small>
              <ChevronRight />
            </button>
          )}
          <button className="where" onClick={() => nav('Location', p.job)}>
            <BriefcaseBusiness />
            {label(p.job)}
            <ChevronRight />
          </button>
        </>
      )}
      {tab === 'Memories' && (
        <>
          <p className="muted">Recorded decisions, transfers and events involving {first(id)}.</p>
          {memories.map((e) => (
            <Event key={e.id} e={e} nav={nav} quote={e.ids[0] === id} />
          ))}
          {!memories.length && <p className="muted">No events recorded yet.</p>}
        </>
      )}
      {tab === 'Persona' && (
        <>
          <div className="tile goal">
            <small>
              <BookOpen />
              Background
            </small>
            {p.persona.backstory}
          </div>
          <Meter
            label="Generosity"
            icon={HandCoins}
            value={100 * p.persona.generosity}
            color="#65e1bb"
          />
          <Meter label="Honesty" icon={Smile} value={100 * p.persona.honesty} color="#e8c66f" />
          <Meter
            label="Risk tolerance"
            icon={Activity}
            value={100 * p.persona.risk_tolerance}
            color="#9cbcff"
          />
          <h3>Decision style</h3>
          <p className="muted">{p.persona.decision_style}</p>
        </>
      )}
      {tab === 'Chat' && p.alive && (
        <>
          <p className="muted">
            Ask about today, money, food, health, rent, work or goals. Replies use local templates and
            the current town records.
          </p>
          <div className="dialogue">
            {messages.map((m, i) => (
              <div className={'bubble ' + (m.me ? 'mine' : '')} key={i}>
                {m.text}
                <small>{m.provider}</small>
              </div>
            ))}
            {pending && <p>Reading records…</p>}
          </div>
          <form onSubmit={send} ref={msg}>
            <input
              name="message"
              maxLength="500"
              aria-label="Your message"
              placeholder={'Ask ' + first(id) + '…'}
            />
            <Button type="submit" label="Send" icon={Send} disabled={pending} />
          </form>
        </>
      )}
    </>
  )
}
function Market({ w, nav, at }) {
  const items = w.prices.filter((p) => !at || p.at === at)
  if (!items.length) return null
  return (
    <>
      <h3>Market prices</h3>
      {items.map((p) => (
        <button
          className="transaction"
          key={p.item}
          onClick={() => (at ? nav('Profile', p.id) : nav('Location', p.at))}
        >
          <Avatar id={p.id} size={34} />
          <span>
            {itemName(p.item)} · {money(p.price_cents)}
            <small>
              {at ? first(p.id) : label(p.at)} · Cost {money(p.wholesale_cents)}
            </small>
          </span>
          <b>{!w.people[p.id].alive ? 'Closed' : p.stock == null ? 'Service' : p.stock + ' left'}</b>
        </button>
      ))}
    </>
  )
}
function Units({ w, at, nav }) {
  const units = w.properties.filter((p) => p.at === at)
  if (!units.length) return null
  return (
    <>
      <h3>Properties</h3>
      {units.map((p) => (
        <div key={p.id} className="tile">
          <div className="row">
            <b>
              {p.kind} #{p.id}
            </b>
            {Math.round(p.condition_points)}% condition
          </div>
          <div className="row">
            Owner <b>{p.ownerId != null ? w.people[p.ownerId].name : 'Town'}</b>
          </div>
          <div className="row">
            Weekly rent <b>{money(p.weekly_rent_cents)}</b>
          </div>
          {p.tenantId != null ? (
            <PersonLine
              p={w.people[p.tenantId]}
              nav={nav}
              remark={p.rent_missed_days ? 'Rent overdue' : 'Occupant'}
            />
          ) : (
            <small>Vacant</small>
          )}
        </div>
      ))}
    </>
  )
}
function Economy({ w, nav }) {
  const [tab, set] = useState('Market')
  const [limit, more] = useState(40)
  const h = w.history[0],
    m = w.metrics
  return (
    <>
      <div className="grid">
        {[
          ['Household funds', funds(w)],
          ['Income today', h.income],
          ['Shopping today', h.spending],
          ['Rent today', h.rent],
        ].map(([k, v]) => (
          <div className="tile" key={k}>
            <small>{k}</small>
            <h2>{money(v)}</h2>
          </div>
        ))}
      </div>
      <div className="tile info">
        <Landmark />
        {w.money.ok ? 'Ledger balanced' : 'Balance mismatch'} · Payday every 7 days
      </div>
      <Switch items={['Market', 'Ledger', 'Aid', 'Metrics']} value={tab} select={set} />
      {tab === 'Market' && <Market w={w} nav={nav} />}
      {tab === 'Ledger' && (
        <>
          <h3>Transactions</h3>
          {w.ledger.slice(0, limit).map((l) => (
            <button key={l.id} className="transaction" onClick={() => nav('Profile', l.from ?? l.to)}>
              <Avatar id={l.from ?? l.to} size={31} />
              <span>
                Day {l.day} · {l.detail}
                <small>
                  {l.payer} → {l.payee}
                </small>
              </span>
              <b>{money(l.cents)}</b>
            </button>
          ))}
          {w.ledger.length > limit && (
            <button className="secondary" onClick={() => more(limit + 40)}>
              Show more
            </button>
          )}
        </>
      )}
      {tab === 'Aid' && (
        <>
          <h3>Open requests · {w.requests.length}</h3>
          {w.requests.length === 0 && <p className="muted">No open requests for help.</p>}
          {w.requests.map((r) => (
            <PersonLine
              key={r.request_id}
              p={w.people[r.id]}
              nav={nav}
              remark={
                'Day ' +
                r.day_posted +
                ' · ' +
                money(r.amount_cents) +
                ' · Severity ' +
                r.claimed_severity +
                '/5'
              }
            />
          ))}
          <h3>Aid given · {money(m.aid_given_cents)}</h3>
          {w.events
            .filter((e) => e.kind === 'give')
            .map((e) => (
              <Event key={e.id} e={e} nav={nav} />
            ))}
        </>
      )}
      {tab === 'Metrics' && (
        <>
          <Rows
            items={[
              ['Wealth Gini', m.gini?.toFixed(3) ?? '—'],
              ['Share held by the richest 20%', Math.round(100 * m.top_wealth_share) + '%'],
              ['Aid given', money(m.aid_given_cents)],
              ['Outstanding loans', money(m.loans_outstanding_cents)],
              ['Ill residents', m.ill_count],
              ['Unemployed', m.unemployed_count],
              ['Evictions', m.evictions],
              ['Arrests', m.arrests],
            ]}
          />
          <h3>Rent as a share of weekly income</h3>
          {w.people
            .filter((p) => m.rent_burden[p.key] != null)
            .map((p) => (
              <PersonLine
                key={p.id}
                p={p}
                nav={nav}
                remark={Math.round(m.rent_burden[p.key] * 100) + '% · ' + p.role}
              />
            ))}
        </>
      )}
    </>
  )
}
function Journal({ w, nav, value }) {
  const [filter, set] = useState(['Days', 'Mail'].includes(value) ? value : 'All')
  const [limit, more] = useState(48)
  const list = w.events.filter(
    (e) =>
      filter === 'All' ||
      e.type === { Mail: 'message', Aid: 'chat', Money: 'money', Town: 'world', Actions: 'work' }[filter]
  )
  return (
    <>
      <Switch
        items={['All', 'Mail', 'Aid', 'Money', 'Town', 'Days']}
        value={filter}
        select={(k) => {
          set(k)
          more(48)
        }}
      />
      {filter === 'Days' ? (
        w.history.map((h) => (
          <article className="report" key={h.day}>
            <div className="reportHead">
              <span>
                <CalendarDays /> Day {h.day}
              </span>
              <span>
                <UsersRound />
                {h.alive} residents
              </span>
            </div>
            <h3>
              {modeName(h.mode)} · {h.ok} of {h.count} actions succeeded
            </h3>
            <div className="totals">
              {[
                ['Income', h.income],
                ['Shopping', h.spending],
                ['Rent paid', h.rent],
                ['Aid given', h.aid],
              ].map(([k, v]) => (
                <div key={k}>
                  <small>{k}</small>
                  <b>{money(v)}</b>
                </div>
              ))}
            </div>
            <details>
              <summary>View day’s activity</summary>
              {w.events
                .filter((e) => e.day === h.day)
                .map((e) => (
                  <Event key={e.id} e={e} nav={nav} />
                ))}
            </details>
          </article>
        ))
      ) : (
        <>
          {list.slice(0, limit).map((e) => (
            <Event key={e.id} e={e} nav={nav} />
          ))}
          {!list.length && <p className="muted">No activity in this category yet.</p>}
          {list.length > limit && (
            <button className="secondary" onClick={() => more(limit + 48)}>
              Show more
            </button>
          )}
        </>
      )}
    </>
  )
}
const changes = [
  [
    Hospital,
    'outbreak',
    'Disease outbreak',
    'Infect one healthy resident. Flu can spread to neighbors on later days.',
  ],
  [
    BriefcaseBusiness,
    'unemployment',
    'Job loss',
    'Remove a salaried job. The resident will miss at least three days of work.',
  ],
  [
    ChartNoAxesCombined,
    'price_shock',
    'Food price shock',
    'Raise wholesale food costs by 50%. Watch the impact on shop balances.',
  ],
  [
    Activity,
    'earthquake',
    'Earthquake',
    'Damage properties, reduce food stocks and test residents’ patience.',
  ],
]
function Influence({ w, act, nav }) {
  const [choice, choose] = useState(''),
    [target, setTarget] = useState(''),
    [busy, wait] = useState(false)
  if (w.ending)
    return (
      <>
        <h3>{w.ending}</h3>
        <button className="primary" onClick={() => nav('Settings')}>
          Set up a new run
        </button>
      </>
    )
  const eligible = w.people.filter(
    (p) => p.alive && (choice === 'outbreak' ? !p.is_ill : p.canFire && p.job_status === 'employed')
  )
  const targeted = ['outbreak', 'unemployment'].includes(choice)
  const apply = async (action, body, notice) => {
    wait(true)
    if (await act(action, body, notice)) {
      choose('')
      setTarget('')
    }
    wait(false)
  }
  return (
    <>
      {!w.continuous && (
        <button
          className="tile action next"
          disabled={busy}
          onClick={() => apply('next', { day: w.day }, 'Daily report added to Journal')}
        >
          <Sunrise />
          <div>
            <b>Skip to tomorrow</b>
            <p>
              Run day {w.day + 1} with {modeName(w.mode)} and see the results at 8:40 AM.
            </p>
          </div>
          <ChevronRight />
        </button>
      )}
      <Mode w={w} act={act} nav={nav} />
      <h3>Town events</h3>
      <p className="muted">Events take effect immediately, even while paused.</p>
      {changes.map(([I, key, name, desc]) => (
        <React.Fragment key={key}>
          <button
            className="tile action"
            disabled={busy}
            aria-expanded={choice === key}
            onClick={() => {
              choose(choice === key ? '' : key)
              setTarget('')
            }}
          >
            <I />
            <div>
              <b>{name}</b>
              <p>{desc}</p>
            </div>
            {choice === key ? <ChevronDown /> : <ChevronRight />}
          </button>
          {choice === key && (
            <>
              {targeted && (
                <select
                  aria-label="Affected resident"
                  value={target}
                  onChange={(e) => setTarget(e.target.value)}
                >
                  <option value="">
                    {eligible.length ? 'Random eligible resident' : 'No eligible residents'}
                  </option>
                  {eligible.map((p) => (
                    <option value={p.key} key={p.id}>
                      {p.name} · {p.role}
                    </option>
                  ))}
                </select>
              )}
              <button
                className="primary"
                disabled={busy || (targeted && !eligible.length)}
                onClick={() => apply('influence', { kind: key, target }, name + ' recorded in Journal')}
              >
                Apply {name.toLowerCase()}
              </button>
            </>
          )}
        </React.Fragment>
      ))}
    </>
  )
}
function Panel({ w, page, nav, back, close, follow, act, cmd }) {
  const { play } = React.useContext(AudioControls)
  const { title, value } = page
  const [query, setQuery] = useState('')
  const ev = title === 'Event' && (w.events.find((e) => e.id === value.id) || value)
  const short = title === 'Profile' || title === 'Location'
  const heading =
    title === 'Profile'
      ? 'Resident'
      : title === 'Location'
        ? label(value)
        : title === 'Event'
          ? 'Activity'
          : title
  const navigate = (k) => {
    cmd('focus', k)
    close()
  }
  const loc = places[value]
  const searched = (p) =>
    (p.name + ' ' + p.role + ' ' + p.key + ' ' + label(p.job))
      .toLowerCase()
      .includes(query.toLowerCase())
  return (
    <aside
      className={'glass panel ' + (title === 'Research' ? 'research ' : '') + (short ? 'compact' : '')}
      role="dialog"
      aria-label={heading}
    >
      <header>
        {back && <Button label="Back" icon={ArrowLeft} onClick={back} />}
        <h2>{title === 'Research' ? 'AI Research' : heading}</h2>
        {title === 'Research' && (
          <small className="accent">
            {w.speed ? '● Live' : w.ending ? 'Run complete' : 'Paused'} · Day {w.day}
          </small>
        )}
        <Button label="Close" icon={X} onClick={close} />
      </header>
      <div className="scroll">
        {title === 'Research' && <Research play={play} key={w.run} w={w} Avatar={Avatar} Mind={Mind} />}
        {title === 'Settings' && <SettingsPanel w={w} act={act} nav={nav} />}
        {title === 'Residents' && (
          <>
            <div className="search">
              <Search />
              <input
                value={query}
                placeholder="Find a resident or job"
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
            <div className="row caption">
              {w.people.filter(searched).length} residents
              <span>{w.alive} in town</span>
            </div>
            {w.people.filter(searched).map((p) => (
              <PersonLine
                key={p.id}
                p={p}
                nav={nav}
                remark={
                  p.role +
                  ' · ' +
                  (p.alive
                    ? p.illness || (p.job_status === 'locked_out' ? 'Out of work' : money(p.cash))
                    : p.action)
                }
              />
            ))}
          </>
        )}
        {title === 'Profile' && <Resident w={w} id={value} nav={nav} follow={follow} />}
        {title === 'Location' && (
          <>
            <p className="muted">{loc[1]} · Willowbrook</p>
            <button className="primary" onClick={() => navigate(value)}>
              <Focus />
              Show on map
            </button>
            <Market w={w} nav={nav} at={value} />
            <Units w={w} at={value} nav={nav} />
            <h3>Here now</h3>
            {!w.people.some((p) => p.alive && !p.trip && p.at === value) && (
              <p className="muted">No one here right now.</p>
            )}
            {w.people
              .filter((p) => p.alive && !p.trip && p.at === value)
              .map((p) => (
                <PersonLine p={p} key={p.id} nav={nav} />
              ))}
            {w.people.some((p) => p.job === value) && (
              <>
                <h3>Based here</h3>
                {w.people
                  .filter((p) => p.job === value)
                  .map((p) => (
                    <PersonLine key={p.id} p={p} nav={nav} remark={p.role} />
                  ))}
              </>
            )}
            <h3>Recent activity</h3>
            {w.events
              .filter((e) => e.at === value)
              .slice(0, 10)
              .map((e) => (
                <Event key={e.id} e={e} nav={nav} />
              ))}
          </>
        )}
        {title === 'Willowbrook' && (
          <>
            <div className="grid">
              {[
                [UsersRound, 'Residents', w.alive],
                [Heart, 'Wellness', average(w) + '%'],
                [HandCoins, 'Aid requests', w.requests.length],
                [Building2, 'Properties', w.properties.length],
              ].map(([I, n, v]) => (
                <div className="tile" key={n}>
                  <small>
                    <I /> {n}
                  </small>
                  <h2>{v}</h2>
                </div>
              ))}
            </div>
            <button className="where" onClick={() => nav('Settings')}>
              <BrainCircuit />
              Mohalla · {w.continuous?.provider || modeName(w.mode)}
              <small>
                Day {w.day} of {w.maxDays}
              </small>
              <ChevronRight />
            </button>
            <h3>Places</h3>
            {Object.entries(places).map(([k, [name, kind]]) => {
              let I = icons[k] || House
              return (
                <button key={k} className="where" onClick={() => nav('Location', k)}>
                  <I />
                  {name}
                  <small>{kind}</small>
                  <ChevronRight />
                </button>
              )
            })}
          </>
        )}
        {title === 'Economy' && <Economy w={w} nav={nav} />}
        {title === 'Journal' && <Journal w={w} nav={nav} value={value} />}
        {title === 'Influence' && <Influence w={w} act={act} nav={nav} />}
        {title === 'Event' && (
          <>
            <div className="row caption">
              Day {ev.day}
              <span>{ev.source || types[ev.type][2]}</span>
            </div>
            <h3>{ev.text}</h3>
            {ev.kind === 'message' && (
              <button className="primary" onClick={() => play(ev.ids[0], ev.text)}>
                <Volume2 />
                Listen to {first(ev.ids[0])}
              </button>
            )}
            {ev.seen && <Mind e={ev} p={w.people[ev.ids[0]]} />}
            {!ev.seen && ev.note && (
              <div className="tile goal">
                <small>
                  <BrainCircuit />
                  Stub decision
                </small>
                {ev.note}
              </div>
            )}
            {ev.ids.map((id) => (
              <PersonLine key={id} p={w.people[id]} nav={nav} />
            ))}
            {ev.at && (
              <button className="where" onClick={() => nav('Location', ev.at)}>
                <MapPin />
                {label(ev.at)}
                <ChevronRight />
              </button>
            )}
          </>
        )}
      </div>
    </aside>
  )
}

function App() {
  const [away, recap] = useState(0)
  const [w, update] = useState(null),
    [stack, open] = useState([]),
    [hide, setHide] = useState(innerWidth <= 820),
    [sound, mute] = useState(false),
    [full, expand] = useState(false),
    [names, showNames] = useState(true),
    [watch, track] = useState(null),
    [toast, notify] = useState(''),
    [view, setView] = useState(() =>
      new URLSearchParams(location.search).get('view') === 'map' ? 'map' : 'pending'
    ),
    [offline, disconnect] = useState(false)
  const canvas = useRef(),
    api = useRef({ labels: true }).current
  const nav = (title, value) => open((p) => [...p, { title, value }])
  const close = () => open([])
  const page = stack.at(-1)
  const active3D = view === 'pending' || view === '3d'
  const cmd = (key, arg) => (view === '3d' ? api.command : api.mapCommand)?.(key, arg)
  const switchMode = () => {
    const next = active3D ? 'map' : 'pending'
    const link = new URL(location.href)
    if (next === 'map') link.searchParams.set('view', 'map')
    else link.searchParams.delete('view')
    history.replaceState(null, '', link)
    setView(next)
  }
  const unfollow = () => {
    track(null)
    api.follow = null
  }
  const follow = (id) => {
    track(id)
    api.follow = id
    close()
    cmd('follow')
  }
  const note = (text) => {
    notify(text)
    clearTimeout(api.note)
    api.note = setTimeout(() => notify(''), 3200)
  }
  const refresh = (world) => {
    if (world.poses) {
      if (world.revision !== api.world?.revision) return
      const { poses, ...tick } = world
      world = { ...api.world, ...tick, people: api.world.people.map((p, i) => ({ ...p, ...poses[i] })) }
    }
    if (api.world && world.run !== api.world.run) {
      unfollow()
      close()
      recap(0)
    }
    if (api.follow != null && !world.people[api.follow].alive) unfollow()

    if (!document.hidden)
      try {
        const last = Number(localStorage.getItem('willow-day-' + world.run)),
          today = day(world.time)
        if (last && last < today && (!api.world || api.wasHidden))
          recap(Math.min(today - last, world.history.length))
        api.wasHidden = false
        if (last !== today) localStorage.setItem('willow-day-' + world.run, String(today))
      } catch {}
    if (api.world && api.world.run !== world.run) api.audio?.stop()
    if (api.world?.day !== world.day) api.audio?.round(world)
    api.world = world
    api.stamp = performance.now()
    update(world)
    disconnect(false)
  }
  const act = async (action, data, toast, onError) => {
    try {
      api.version = (api.version || 0) + 1
      const version = api.version
      api.thinking = ['brain', 'continuous'].includes(action)
      const res = await request(action, data)
      if (version !== api.version) return false
      refresh(res)
      if (toast) note(toast)
      return true
    } catch (e) {
      onError?.(e.message)
      note(e.message)
      return false
    } finally {
      api.thinking = false
    }
  }
  const speed = (n) => (api.world?.ending ? open([{ title: 'Settings' }]) : act('speed', { speed: n }))
  useEffect(() => {
    api.person = (id) => nav('Profile', id)
    api.location = (k) => nav('Location', k)
    api.unfollow = unfollow
    let timer,
      disposed = false
    async function refreshWorld() {
      const version = api.version
      try {
        const world = await request('world' + (api.world ? '?since=' + api.world.revision : ''))
        if (api.version === version) refresh(world)
      } catch {
        if (!api.thinking) disconnect(true)
      }
      if (!disposed) timer = setTimeout(refreshWorld, document.hidden ? 10000 : 1200)
    }
    const initial = document.getElementById('town-state')
    try {
      if (initial?.textContent) refresh(JSON.parse(initial.textContent))
    } catch {}
    if (api.world) timer = setTimeout(refreshWorld, 1200)
    else refreshWorld()
    const keys = (e) => {
      if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return
      if (e.key === 'Escape') close()
      if (e.code === 'Space' && e.target.tagName !== 'BUTTON') {
        e.preventDefault()
        speed(api.world?.speed ? 0 : 1)
      }
    }
    const markHidden = () => {
      if (document.hidden) api.wasHidden = true
    }
    document.addEventListener('visibilitychange', markHidden)
    const fullscreen = () => expand(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', fullscreen)
    window.addEventListener('keydown', keys)
    return () => {
      clearTimeout(timer)
      disposed = true
      document.removeEventListener('visibilitychange', markHidden)
      window.removeEventListener('keydown', keys)
      document.removeEventListener('fullscreenchange', fullscreen)
    }
  }, [])
  useEffect(() => {
    if (!active3D) return
    const controller = new AbortController()
    const { signal } = controller
    let dispose, timeout
    const fallback = (e) => {
      if (signal.aborted) return
      console.warn('3D unavailable, keeping the live map.', e)
      controller.abort()
      setView('failed')
    }
    api.ready = () => {
      if (signal.aborted) return
      clearTimeout(timeout)
      setView('3d')
    }
    api.fail = fallback
    const start = setTimeout(async () => {
      try {
        const { initScene } = await import('./scene')
        if (!signal.aborted) dispose = await initScene(canvas.current, api, signal)
      } catch (e) {
        fallback(e)
      }
    }, 120)
    timeout = setTimeout(() => fallback(new Error('Scene timed out')), 18000)
    return () => {
      clearTimeout(start)
      clearTimeout(timeout)
      controller.abort()
      dispose?.()
      api.command = null
    }
  }, [active3D, api])
  const [speaker, setSpeaker] = useState(null)
  const [options, configure] = useState(defaults)
  const wet = rainAt(w, options.weather)
  const change = (patch) => configure((prev) => ({ ...prev, ...patch }))
  function enable() {
    if (!api.audio) {
      api.audio = soundscape(note, setSpeaker)
      api.audio.update(options, w)
      mute(true)
    }
    return api.audio
  }
  const play = (id, line) => enable().play(id, line)
  function audio() {
    if (api.audio) {
      api.audio.close()
      api.audio = null
      mute(false)
    } else enable().round(w)
  }
  useEffect(() => {
    api.audio?.update(options, w)
  }, [options, w])
  useEffect(() => {
    if (!options.read) api.audio?.stop()
  }, [options.read])
  useEffect(() => () => api.audio?.close(), [])
  const time = w ? w.time % 1440 : 540
  const night = time < 345 || time >= 1160
  const Weather = night ? Moon : time < 450 || time > 1040 ? CloudSun : Sun
  return (
    <AudioControls.Provider value={{ options, change, audio, sound, play, w }}>
      <main>
        <div className="canvas" ref={canvas} />
        {!w && (
          <div className="loading no-world" role="status">
            <Globe2 className="accent" />
            <b>Living World</b>
            <span>
              {offline
                ? 'The town server is taking too long. Retrying automatically…'
                : 'Connecting to Willowbrook…'}
            </span>
            {offline && <button onClick={() => location.reload()}>Reconnect</button>}
          </div>
        )}
        {w && view !== '3d' && (
          <LightMap api={api} w={w} watch={watch} night={night} names={names} Avatar={Avatar} />
        )}
        {w && (
          <>
            <div className="overlays" hidden={view !== '3d'}>
              {Object.keys(places).map((k) => {
                const I = icons[k] || House
                return (
                  <button
                    id={'site-' + k}
                    key={k}
                    className="marker place"
                    onClick={() => nav('Location', k)}
                  >
                    <I />
                    {nameFor(k)}
                  </button>
                )
              })}
              {w.people.map((p) => (
                <button
                  key={p.id}
                  id={'name-' + p.id}
                  className={'marker human ' + (watch === p.id ? 'watch' : '')}
                  onClick={() => nav('Profile', p.id)}
                >
                  <span />
                  {first(p.id)}
                </button>
              ))}
            </div>
            {wet && <Rain />}
            <div className="hud">
              {speaker && (
                <button
                  className="glass speaker"
                  title="Stop speaking"
                  onClick={() => api.audio?.stop()}
                >
                  <Avatar id={speaker.id} size={31} />
                  <span>
                    <b>{first(speaker.id)}</b> {speaker.text}
                  </span>
                  <X />
                </button>
              )}
              <div className="corner">
                <button className="glass brand" onClick={() => open([{ title: 'Willowbrook' }])}>
                  <span className="logo">
                    <Globe2 />
                  </span>
                  <div>
                    <h1>Living World</h1>
                    <small>
                      Willowbrook <ChevronDown />
                    </small>
                  </div>
                </button>
                <div className="glass stats">
                  <Button
                    label="Residents"
                    icon={UsersRound}
                    onClick={() => open([{ title: 'Residents' }])}
                  >
                    {w.alive}
                  </Button>
                  <Button
                    label="Household funds"
                    icon={Coins}
                    onClick={() => open([{ title: 'Economy' }])}
                  >
                    {money(funds(w))}
                  </Button>
                  <Button
                    label="Average wellness"
                    icon={Heart}
                    onClick={() => open([{ title: 'Willowbrook' }])}
                  >
                    {average(w)}%
                  </Button>
                </div>
              </div>
              <div className="glass time">
                <Weather className={night ? 'moon' : 'sun'} fill={night ? '#c6d6ff' : '#ffcb60'} />
                <b>Day {day(w.time)}</b>
                <span className="sep">·</span>
                <b className="clock">{clock(w.time)}</b>
                <span className="vline" />
                <Button
                  label={w.ending ? 'Run complete' : w.speed ? 'Pause' : 'Resume'}
                  icon={w.ending ? Check : w.speed ? Pause : Play}
                  className="pause"
                  onClick={() => speed(w.speed ? 0 : 1)}
                  active={!w.speed}
                />
                {[1, 2, 5].map((n) => (
                  <Button
                    key={n}
                    label={n + '× speed'}
                    className="rate"
                    disabled={!!w.ending}
                    active={n === w.speed}
                    onClick={() => speed(n)}
                  >
                    {n}×
                  </Button>
                ))}
              </div>
              <div className="utilities glass">
                <Button
                  label={sound ? 'Mute ambience' : 'Enable ambience'}
                  icon={sound ? Volume2 : VolumeX}
                  active={sound}
                  onClick={audio}
                />
                <Button
                  className="max"
                  label={full ? 'Exit full screen' : 'Full screen'}
                  icon={full ? Minimize : Maximize}
                  onClick={async () => {
                    try {
                      if (full) await document.exitFullscreen()
                      else await document.documentElement.requestFullscreen()
                    } catch {
                      note('Full screen is unavailable here.')
                    }
                  }}
                />
                <Button label="Settings" icon={Settings} onClick={() => open([{ title: 'Settings' }])} />
              </div>
              {!page && (
                <Feed
                  w={w}
                  nav={nav}
                  hide={hide}
                  setHide={setHide}
                  away={away}
                  dismiss={() => recap(0)}
                />
              )}
              <button
                className={'glass mode-button ' + view}
                onClick={switchMode}
                title={active3D ? 'Switch to the lightweight live map' : 'Load the 3D town'}
              >
                {view === '3d' ? (
                  <>
                    <Map />
                    Live map
                  </>
                ) : view === 'pending' ? (
                  <>
                    <LoaderCircle />
                    Loading 3D · Stay on map
                  </>
                ) : (
                  <>
                    <Box />
                    {view === 'failed' ? 'Retry 3D' : 'Open 3D'}
                  </>
                )}
              </button>
              <div className="tools">
                <div className="glass">
                  <Button
                    label={names ? 'Hide labels' : 'Show labels'}
                    icon={names ? Eye : EyeOff}
                    onClick={() => {
                      api.labels = !names
                      showNames(!names)
                    }}
                  />
                  {view === '3d' && (
                    <Button icon={RotateCw} label="Rotate view" onClick={() => cmd('rotate', 1)} />
                  )}
                </div>
                <div className="glass">
                  <Button icon={Plus} label="Zoom in" onClick={() => cmd('zoom', 0.76)} />
                  <Button icon={Minus} label="Zoom out" onClick={() => cmd('zoom', 1.28)} />
                  <Button
                    icon={Focus}
                    label="Reset camera"
                    onClick={() => {
                      unfollow()
                      cmd('reset')
                    }}
                  />
                </div>
              </div>
              <nav className="glass">
                {tabs.map(([n, I]) => (
                  <Button
                    key={n}
                    icon={I}
                    active={page?.title === n || (!page && n === 'Town')}
                    label={n}
                    onClick={() => {
                      if (n === 'Town') {
                        unfollow()
                        close()
                        cmd('reset')
                      } else if (page?.title === n) close()
                      else open([{ title: n }])
                    }}
                  >
                    <span>{n}</span>
                  </Button>
                ))}
              </nav>
              {watch != null && (
                <div className="glass following">
                  <button onClick={() => nav('Profile', watch)}>
                    <Avatar id={watch} size={32} />
                    <div>
                      <small>Following {first(watch)}</small>
                      {w.people[watch].action}
                    </div>
                  </button>
                  <Button
                    label="Stop following"
                    icon={X}
                    onClick={() => {
                      unfollow()
                      cmd('reset')
                    }}
                  />
                </div>
              )}
              {page && (
                <Panel
                  key={stack.length + page.title + (page.value?.id || page.value || '')}
                  w={w}
                  nav={nav}
                  page={page}
                  close={close}
                  back={stack.length > 1 ? () => open((s) => s.slice(0, -1)) : null}
                  follow={follow}
                  act={act}
                  cmd={(k, v) => {
                    unfollow()
                    cmd(k, v)
                  }}
                />
              )}
              {(toast || offline) && (
                <div className="glass toast">{offline ? 'Disconnected · Retrying…' : toast}</div>
              )}
            </div>
          </>
        )}
      </main>
    </AudioControls.Provider>
  )
}
createRoot(document.querySelector('#root')).render(<App />)
