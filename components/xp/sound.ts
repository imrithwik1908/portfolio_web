// Small sounds, all made in the browser with the Web Audio API (no audio files): a soft tick for
// clicks on links and buttons, a lower, rounder one for clicks on empty space, and a soft tap for
// each letter of the opening. Quiet by design. Off with one switch (remembered), and
// silent until the visitor has clicked or pressed a key, because browsers don't allow sound
// before that.

const KEY = "xp-sound"
let ctx: AudioContext | null = null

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

// The opening's letters: one soft, low tap each, like a pen set down. Returns a handle that fades
// everything out at once (for a skip), or null when sound can't play. Times are ms from now.
export function ink() {
  const c = live()
  if (!c) return null
  const out = c.createGain()
  out.connect(c.destination)
  const base = c.currentTime
  const tap = (atMs: number, i: number) => {
    const t = base + atMs / 1000, f = 900 + ((i * 37) % 7) * 40
    const o = c.createOscillator(), g = c.createGain()
    o.type = "sine"
    o.frequency.setValueAtTime(f, t)
    o.frequency.exponentialRampToValueAtTime(f * 0.6, t + 0.05)
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(0.022, t + 0.005)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12)
    o.connect(g).connect(out)
    o.start(t)
    o.stop(t + 0.14)
  }
  return {
    tap,
    stop: () => {
      const t = c.currentTime
      out.gain.setValueAtTime(out.gain.value, t)
      out.gain.linearRampToValueAtTime(0, t + 0.12)
      window.setTimeout(() => out.disconnect(), 300)
    },
  }
}
