// Small sounds, all made in the browser with the Web Audio API (no audio files): a soft tick for
// clicks on links and buttons, a lower, rounder one for clicks on empty space, and the scratch of
// chalk for the opening's pen strokes. Quiet by design. Off with one switch (remembered), and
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

// Chalk for the opening. Returns a handle that fades everything out at once (for a skip), or null
// when sound can't play. Times are in milliseconds from now.
export function chalkboard() {
  const c = live()
  if (!c) return null
  const out = c.createGain()
  out.connect(c.destination)
  const base = c.currentTime
  const at = (ms: number) => base + ms / 1000

  // The pen dragging through the joined word: one continuous scratch that follows the pen's speed
  // (0 to 1, sampled every few milliseconds), louder and brighter when it's fast and almost silent
  // where it slows into a turn, with a little jitter at every sample so it's grit, not hiss.
  const line = (pts: { at: number; v: number }[]) => {
    if (pts.length < 2) return
    const t0 = at(pts[0].at), t1 = at(pts[pts.length - 1].at)
    const src = c.createBufferSource()
    src.buffer = noise(c)
    src.loop = true
    const band = c.createBiquadFilter()
    band.type = "bandpass"
    band.Q.value = 1.1
    const low = c.createBiquadFilter()
    low.type = "highpass"
    low.frequency.value = 600
    const g = c.createGain()
    g.gain.setValueAtTime(0.0001, t0)
    band.frequency.setValueAtTime(1600, t0)
    for (const p of pts) {
      const t = at(p.at), j = 0.65 + Math.random() * 0.7
      g.gain.linearRampToValueAtTime((0.004 + 0.06 * p.v) * j, t)
      band.frequency.linearRampToValueAtTime(1400 + 2600 * p.v + Math.random() * 350, t)
    }
    g.gain.linearRampToValueAtTime(0.0001, t1 + 0.05)
    src.connect(band).connect(low).connect(g).connect(out)
    src.start(t0, Math.random())
    src.stop(t1 + 0.1)
  }

  // A short scratch: a corner, or the t's cross.
  const stroke = (atMs: number, durMs: number) => {
    const t = at(atMs), d = Math.max(0.025, durMs / 1000)
    const src = c.createBufferSource()
    src.buffer = noise(c)
    src.playbackRate.value = 0.85 + Math.random() * 0.3
    const band = c.createBiquadFilter()
    band.type = "bandpass"
    band.frequency.value = 2600 + Math.random() * 900
    band.Q.value = 0.9
    const low = c.createBiquadFilter()
    low.type = "highpass"
    low.frequency.value = 700
    const g = c.createGain()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(0.05, t + Math.min(0.02, d / 3))
    for (let s = t + 0.03; s < t + d - 0.03; s += 0.018 + Math.random() * 0.02) g.gain.linearRampToValueAtTime(0.022 + Math.random() * 0.04, s)
    g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.04)
    src.connect(band).connect(low).connect(g).connect(out)
    src.start(t, Math.random() * 1.5)
    src.stop(t + d + 0.06)
  }

  // A dot: chalk tapped on, a tiny knock and a crumb of grit.
  const dot = (atMs: number) => {
    const t = at(atMs)
    const o = c.createOscillator(), og = c.createGain()
    o.type = "sine"
    o.frequency.setValueAtTime(190, t)
    o.frequency.exponentialRampToValueAtTime(90, t + 0.05)
    og.gain.setValueAtTime(0.0001, t)
    og.gain.exponentialRampToValueAtTime(0.06, t + 0.003)
    og.gain.exponentialRampToValueAtTime(0.0001, t + 0.08)
    o.connect(og).connect(out)
    o.start(t)
    o.stop(t + 0.1)
    stroke(atMs, 40)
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
    lp.frequency.setValueAtTime(260, t)
    lp.frequency.exponentialRampToValueAtTime(1500, t + d * 0.45)
    lp.frequency.exponentialRampToValueAtTime(240, t + d)
    const g = c.createGain()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(0.05, t + d * 0.45)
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
    line,
    stroke,
    dot,
    whoosh,
    stop: () => {
      const t = c.currentTime
      out.gain.setValueAtTime(out.gain.value, t)
      out.gain.linearRampToValueAtTime(0, t + 0.12)
      window.setTimeout(() => out.disconnect(), 300)
    },
  }
}
