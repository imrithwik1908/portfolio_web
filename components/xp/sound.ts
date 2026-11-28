// Small sounds, all made in the browser with the Web Audio API (no audio files): a soft tick for
// clicks on links and buttons, a lower, rounder one for clicks on empty space, and the keys of a
// typewriter for the opening. Quiet by design. Off with one switch (remembered), and
// silent until the visitor has clicked or pressed a key, because browsers don't allow sound
// before that.

const KEY = "xp-sound"
let ctx: AudioContext | null = null
let grit: AudioBuffer | null = null

export function soundOn() {
  try { return localStorage.getItem(KEY) !== "off" } catch { return true }
}

export function setSound(on: boolean) {
  try { localStorage.setItem(KEY, on ? "on" : "off") } catch { /* storage blocked: lasts this page only */ }
  window.dispatchEvent(new CustomEvent("xp:sound", { detail: on }))
  if (on) tick()
}

// Called on the first click or key press: the only moment a browser lets audio start.
export function unlock() {
  if (!soundOn()) return
  if (!ctx) {
    const C = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!C) return
    ctx = new C()
  }
  if (ctx.state === "suspended") void ctx.resume()
}

// A context that can be heard right now, or null (never queue sounds to burst out later).
function live() {
  return soundOn() && ctx && ctx.state === "running" ? ctx : null
}

function noise(c: AudioContext) {
  if (grit) return grit
  grit = c.createBuffer(1, c.sampleRate * 2, c.sampleRate)
  const d = grit.getChannelData(0)
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  return grit
}

// A click on something that does something: short, bright, barely there.
export function tick() {
  const c = live()
  if (!c) return
  const t = c.currentTime
  const o = c.createOscillator(), g = c.createGain()
  o.type = "triangle"
  o.frequency.setValueAtTime(2300, t)
  o.frequency.exponentialRampToValueAtTime(1500, t + 0.03)
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(0.03, t + 0.004)
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06)
  o.connect(g).connect(c.destination)
  o.start(t)
  o.stop(t + 0.07)
}

// A click on empty space: a low, round drop, like a pebble into still water.
export function drop() {
  const c = live()
  if (!c) return
  const t = c.currentTime
  const o = c.createOscillator(), g = c.createGain()
  o.type = "sine"
  o.frequency.setValueAtTime(520, t)
  o.frequency.exponentialRampToValueAtTime(260, t + 0.16)
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(0.035, t + 0.008)
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3)
  o.connect(g).connect(c.destination)
  o.start(t)
  o.stop(t + 0.32)
}

// A typewriter for the opening. Returns a handle that fades everything out at once (for a skip),
// or null when sound can't play. Times are in milliseconds from now.
export function typewriter() {
  const c = live()
  if (!c) return null
  const out = c.createGain()
  out.connect(c.destination)
  const base = c.currentTime
  const at = (ms: number) => base + ms / 1000

  // A burst of bright noise: the type bar hitting the platen, or the key coming back up.
  const snap = (t: number, gain: number, freq: number, len: number) => {
    const src = c.createBufferSource()
    src.buffer = noise(c)
    const band = c.createBiquadFilter()
    band.type = "bandpass"
    band.frequency.value = freq
    band.Q.value = 1.4
    const g = c.createGain()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(gain, t + 0.002)
    g.gain.exponentialRampToValueAtTime(0.0001, t + len)
    src.connect(band).connect(g).connect(out)
    src.start(t, Math.random() * 1.5)
    src.stop(t + len + 0.02)
  }

  // One key: the strike (a sharp click over a short, low body thump), then the softer return.
  // Each key is tuned a little differently, as real ones are.
  const key = (atMs: number, i: number) => {
    const t = at(atMs), v = ((i * 37) % 11) / 11
    snap(t, 0.09, 3200 + v * 1400, 0.035)
    const o = c.createOscillator(), og = c.createGain()
    o.type = "sine"
    o.frequency.setValueAtTime(150 + v * 40, t)
    o.frequency.exponentialRampToValueAtTime(70, t + 0.06)
    og.gain.setValueAtTime(0.0001, t)
    og.gain.exponentialRampToValueAtTime(0.07, t + 0.003)
    og.gain.exponentialRampToValueAtTime(0.0001, t + 0.09)
    o.connect(og).connect(out)
    o.start(t)
    o.stop(t + 0.1)
    snap(t + 0.07 + v * 0.02, 0.025, 2200 + v * 600, 0.025)
  }

  // The bell at the end of the line: two bright partials, ringing out.
  const bell = (atMs: number) => {
    const t = at(atMs)
    for (const [f, g0] of [[2093, 0.03], [5230, 0.012]] as const) {
      const o = c.createOscillator(), g = c.createGain()
      o.type = "sine"
      o.frequency.value = f
      g.gain.setValueAtTime(0.0001, t)
      g.gain.exponentialRampToValueAtTime(g0, t + 0.004)
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.1)
      o.connect(g).connect(out)
      o.start(t)
      o.stop(t + 1.15)
    }
  }

  // The camera's move down into the page: air rising and falling, then a soft, low settle.
  const whoosh = (atMs: number, durMs: number) => {
    const t = at(atMs), d = durMs / 1000
    const src = c.createBufferSource()
    src.buffer = noise(c)
    src.loop = true
    const lp = c.createBiquadFilter()
    lp.type = "lowpass"
    lp.Q.value = 0.8
    lp.frequency.setValueAtTime(240, t)
    lp.frequency.exponentialRampToValueAtTime(1300, t + d * 0.45)
    lp.frequency.exponentialRampToValueAtTime(220, t + d)
    const g = c.createGain()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(0.04, t + d * 0.45)
    g.gain.exponentialRampToValueAtTime(0.0001, t + d)
    src.connect(lp).connect(g).connect(out)
    src.start(t)
    src.stop(t + d + 0.05)
    const o = c.createOscillator(), og = c.createGain()
    o.type = "sine"
    o.frequency.setValueAtTime(150, t + d - 0.04)
    o.frequency.exponentialRampToValueAtTime(95, t + d + 0.25)
    og.gain.setValueAtTime(0.0001, t + d - 0.04)
    og.gain.exponentialRampToValueAtTime(0.03, t + d)
    og.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.35)
    o.connect(og).connect(out)
    o.start(t + d - 0.04)
    o.stop(t + d + 0.4)
  }

  return {
    key,
    bell,
    whoosh,
    stop: () => {
      const t = c.currentTime
      out.gain.setValueAtTime(out.gain.value, t)
      out.gain.linearRampToValueAtTime(0, t + 0.12)
      window.setTimeout(() => out.disconnect(), 300)
    },
  }
}
