export const defaults = { weather: 'Auto', voice: 0.84, ambient: 0.48, birds: true, read: true }
export function rainAt(w, mode) {
  if (mode !== 'Auto') return mode === 'Rain'
  return !!w && (w.day * 17 + Math.floor(w.time / 180)) % 7 === 2
}
export function soundscape(notify, onSpeaker) {
  const ctx = new AudioContext(),
    bed = ctx.createGain(),
    rain = ctx.createGain(),
    wind = ctx.createGain()
  bed.connect(ctx.destination)
  let settings = defaults,
    wet = false,
    night = false,
    closed = false,
    spoken = 0,
    clip,
    speaking = false
  const queue = []
  const timers = new Set()
  function later(fn, ms) {
    const t = setTimeout(() => {
      timers.delete(t)
      if (!closed) fn()
    }, ms)
    timers.add(t)
  }
  const noise = ctx.createBuffer(2, ctx.sampleRate * 7, ctx.sampleRate)
  for (let c = 0; c < 2; c++) {
    const samples = noise.getChannelData(c)
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
  }
  function layer(filter, hz, gain) {
    const source = ctx.createBufferSource(),
      f = ctx.createBiquadFilter()
    source.buffer = noise
    source.loop = true
    f.type = filter
    f.frequency.value = hz
    gain.gain.value = 0
    source.connect(f).connect(gain).connect(bed)
    source.start()
    return f
  }
  const air = layer('lowpass', 480, wind)
  layer('lowpass', 5500, rain)
  function tone(t, from, to, duration, amp, pan) {
    const o = ctx.createOscillator(),
      g = ctx.createGain(),
      p = ctx.createStereoPanner()
    p.pan.value = pan
    o.frequency.setValueAtTime(from, t)
    o.frequency.exponentialRampToValueAtTime(to, t + duration)
    g.gain.setValueAtTime(0.00001, t)
    g.gain.exponentialRampToValueAtTime(amp, t + duration * 0.15)
    g.gain.exponentialRampToValueAtTime(0.00001, t + duration)
    o.connect(g).connect(p).connect(bed)
    o.start(t)
    o.stop(t + duration + 0.02)
  }
  function environment() {
    const t = ctx.currentTime
    if (wet)
      for (let i = 0; i < 15; i++) {
        const f = 400 + Math.random() * 1600
        tone(
          t + Math.random() * 0.45,
          f,
          f * 0.45,
          0.025 + Math.random() * 0.05,
          0.009 + Math.random() * 0.013,
          Math.random() * 2 - 1
        )
      }
    air.frequency.setTargetAtTime(310 + Math.random() * 410, t, 1.25)
    later(environment, 460)
  }
  function birds() {
    if (settings.birds && !wet) {
      const pan = Math.random() * 1.6 - 0.8,
        base = night ? 4200 : 1450 + Math.random() * 1400
      for (let i = 0; i < (night ? 6 : 3); i++)
        tone(
          ctx.currentTime + i * (night ? 0.08 : 0.16),
          base,
          night ? 4000 : base * (i === 1 ? 0.74 : 1.57),
          night ? 0.055 : 0.145,
          night ? 0.009 : 0.029,
          pan
        )
    }
    later(birds, night ? 1900 + Math.random() * 3000 : 3500 + Math.random() * 6400)
  }
  function traffic() {
    const s = ctx.createBufferSource(),
      f = ctx.createBiquadFilter(),
      p = ctx.createStereoPanner(),
      g = ctx.createGain(),
      t = ctx.currentTime
    s.buffer = noise
    f.type = 'lowpass'
    f.frequency.value = 380
    p.pan.setValueAtTime(-0.93, t)
    p.pan.linearRampToValueAtTime(0.94, t + 5)
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(night ? 0.04 : 0.23, t + 2.5)
    g.gain.linearRampToValueAtTime(0, t + 5)
    s.connect(f).connect(p).connect(g).connect(bed)
    s.start()
    s.stop(t + 5)
    later(traffic, 13000 + Math.random() * 21000)
  }
  function update(opts, w) {
    settings = opts
    wet = rainAt(w, opts.weather)
    night = w && (w.time % 1440 < 345 || w.time % 1440 >= 1160)
    bed.gain.setTargetAtTime(settings.ambient * (speaking ? 0.4 : 1), ctx.currentTime, 0.12)
    wind.gain.setTargetAtTime(wet ? 0.17 : 0.095, ctx.currentTime, 0.6)
    rain.gain.setTargetAtTime(wet ? 0.19 : 0, ctx.currentTime, 0.65)
    if (clip) clip.volume = settings.voice
  }
  function cancel() {
    spoken++
    speaking = false
    onSpeaker(null)
    if (clip) {
      clip.pause()
      URL.revokeObjectURL(clip.src)
      clip = null
    }
    window.speechSynthesis?.cancel()
    bed.gain.setTargetAtTime(settings.ambient, ctx.currentTime, 0.15)
  }
  function play(id, line) {
    if (closed || !settings.voice) return
    cancel()
    const token = spoken,
      text = line.replace(/^To [^·]+ · /, '').replaceAll('_', ' ')
    speaking = true
    onSpeaker({ id, text })
    bed.gain.setTargetAtTime(settings.ambient * 0.36, ctx.currentTime, 0.15)
    const done = () => {
      if (token !== spoken) return
      cancel()
      later(next, 900)
    }
    async function fallback() {
      if (token !== spoken) return
      try {
        const r = await fetch('/api/voice', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id, text: text.slice(0, 500) }),
        })
        if (!r.ok) throw Error()
        const blob = await r.blob()
        if (token !== spoken) return
        clip = new Audio(URL.createObjectURL(blob))
        clip.volume = settings.voice
        clip.playbackRate = 0.96 + (id % 5) * 0.023
        clip.onended = done
        clip.onerror = done
        await clip.play()
      } catch {
        if (token === spoken) {
          notify('Speech unavailable on this device')
          done()
        }
      }
    }
    const voices =
      window.speechSynthesis?.getVoices().filter((v) => v.lang.startsWith('en') && v.localService) || []
    if (voices.length) {
      const u = new SpeechSynthesisUtterance(text)
      u.voice = voices[id % voices.length]
      u.rate = 0.91 + (id % 5) * 0.035
      u.pitch = 0.92 + (id % 7) * 0.035
      u.volume = settings.voice
      u.onend = done
      u.onerror = fallback
      window.speechSynthesis.speak(u)
    } else fallback()
    later(done, 40000)
  }
  function next() {
    if (!speaking && settings.read && queue.length && !document.hidden) {
      const e = queue.shift()
      play(e.ids[0], e.text)
    }
  }
  function round(w) {
    queue.length = 0
    if (settings.read) queue.push(...w.events.filter((e) => e.day === w.day && e.kind === 'message'))
    next()
  }
  ctx.resume()
  environment()
  later(birds, 700)
  later(traffic, 4500)
  window.speechSynthesis?.getVoices()
  return {
    update,
    play,
    round,
    stop: cancel,
    close() {
      closed = true
      cancel()
      for (const t of timers) clearTimeout(t)
      ctx.close()
    },
  }
}
