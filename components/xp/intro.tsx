"use client"

import { useEffect, useRef, useState } from "react"
import { NAME, TypedName } from "@/components/xp/typed-name"
import { typewriter } from "@/components/xp/sound"

// The opening: my name, typed, and filmed slowly. About five and a half seconds.
//
// A cursor blinks in the dark, seen close and a little tilted. Then "Rithwik" is typed one key at
// a time, in an uneven human rhythm, each letter striking in with a small press, while the camera
// drifts along behind the cursor and slowly eases out. When the name is done the cursor blinks, a
// bell rings, and the camera pulls back to the whole word; then it glides down into
// "Hi, I'm Rithwik" and lands exactly on the heading's own letters, the bars and the dark lifting
// as it goes.
//
// Everything is computed from one clock, so any moment can be drawn on its own: ?intro-at=<ms>
// holds that moment, for tuning. Once per visit, homepage only. Any key, click or scroll finishes
// it at once; never shown with reduced motion (the inline script in the layout decides before the
// first paint).

const START = 850 // the cursor blinks a beat before the first key
const GAPS = [0, 270, 215, 300, 235, 280, 250] // between keys: a person, not a metronome
const STRIKE = 150 // a letter pressing in
const BLINK = 530
const HOLD = 520 // the finished name, the cursor blinking
const BACK = 1150 // the camera pulling back to the whole name
const GLIDE_MS = 1500 // down into the heading
const SETTLE = 250 // the handover to the heading's letters
const ZOOM = [2.1, 1.3] // how close the camera is, as a multiple of the overview, from the first key to the last
const TILT = [-3, -0.8] // degrees

type Box = { left: number; top: number; font: string }

const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const smooth = (t: number) => { t = clamp01(t); return t * t * (3 - 2 * t) }
const inOut = (t: number) => { t = clamp01(t); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2 }
const easeOut = (t: number) => 1 - Math.pow(1 - clamp01(t), 3)

// Mounted once in the layout. "Watch the intro again" (in the command menu) asks for a fresh run
// in place, without reloading, so the click that asked for it also lets the keys be heard.
export function Intro() {
  const [run, setRun] = useState(0)
  useEffect(() => {
    const again = () => {
      const html = document.documentElement
      delete html.dataset.intro
      html.classList.add("is-intro")
      setRun((v) => v + 1)
    }
    window.addEventListener("xp:replay", again)
    return () => window.removeEventListener("xp:replay", again)
  }, [])
  return <Run key={run} />
}

function Run() {
  const [phase, setPhase] = useState<"play" | "leave" | "gone">("play")
  const [box, setBox] = useState<Box | null>(null)
  const letters = useRef<(HTMLSpanElement | null)[]>([])
  const hand = useRef<HTMLDivElement>(null)
  const caret = useRef<HTMLElement>(null)
  const root = useRef<HTMLDivElement>(null)
  const done = useRef(false)
  const endRef = useRef<(fast: boolean) => void>(() => {})
  const keys = useRef<ReturnType<typeof typewriter>>(null)
  const raf = useRef(0)

  useEffect(() => {
    const html = document.documentElement
    const forced = new URLSearchParams(window.location.search).has("intro-at")
    if (html.dataset.intro === "off" && !forced) { setPhase("gone"); return }
    if (forced) { delete html.dataset.intro; html.classList.add("is-intro") }
    const target = document.querySelector<HTMLElement>(".xp-hero h1 .xp-name-type")
    if (!target) { html.classList.remove("is-intro"); setPhase("gone"); return }
    try { sessionStorage.setItem("xp-intro", "1") } catch { /* storage blocked: it plays again next time */ }
    html.classList.add("is-writing", "intro-done")
    window.scrollTo(0, 0)

    let alive = true
    let timer = 0
    endRef.current = (fast) => {
      if (done.current) return
      done.current = true
      cancelAnimationFrame(raf.current)
      html.classList.remove("is-intro", "is-writing")
      if (fast) { root.current?.classList.add("is-skip"); keys.current?.stop() }
      setPhase("leave")
      timer = window.setTimeout(() => setPhase("gone"), fast ? 500 : SETTLE + 60)
    }

    // The heading's letters are where the typing has to land, exactly.
    document.fonts.ready.then(() => {
      if (!alive) return
      const r = target.getBoundingClientRect()
      setBox({ left: r.left, top: r.top, font: getComputedStyle(target.parentElement ?? target).fontSize }) // the name's own size is relative to this
    })

    const skip = () => endRef.current(true)
    const onKey = (e: KeyboardEvent) => { if (!e.metaKey && !e.ctrlKey) skip() }
    const onHide = () => { if (document.hidden) keys.current?.stop() } // the picture catches up on its own clock; the sound would not
    window.addEventListener("keydown", onKey)
    window.addEventListener("pointerdown", skip)
    window.addEventListener("wheel", skip, { passive: true })
    window.addEventListener("touchmove", skip, { passive: true })
    document.addEventListener("visibilitychange", onHide)
    return () => {
      alive = false
      window.clearTimeout(timer)
      cancelAnimationFrame(raf.current)
      window.removeEventListener("keydown", onKey)
      window.removeEventListener("pointerdown", skip)
      window.removeEventListener("wheel", skip)
      window.removeEventListener("touchmove", skip)
      document.removeEventListener("visibilitychange", onHide)
      html.classList.remove("is-intro", "is-writing")
      keys.current?.stop()
    }
  }, [])

  // Plan the whole shot from the measured letters, then play it on one clock.
  useEffect(() => {
    const el = hand.current, wrap = root.current, cur = caret.current
    if (!box || !el || !wrap || !cur || letters.current.some((l) => !l)) return
    const L = letters.current as HTMLSpanElement[]

    // Line the hand's letters up with the heading's to the pixel, before anything moves.
    const inner = el.firstElementChild!.getBoundingClientRect()
    const handLeft = box.left + (box.left - inner.left), handTop = box.top + (box.top - inner.top)
    el.style.left = `${handLeft}px`
    el.style.top = `${handTop}px`

    const W = window.innerWidth || document.documentElement.clientWidth, H = window.innerHeight || document.documentElement.clientHeight
    const C = { x: W / 2, y: H * 0.47 }
    const midY = inner.top - box.top + inner.height * 0.55 // the middle of the letters, in the hand's pixels
    const edge = L.map((l) => l.offsetLeft + l.offsetWidth) // the cursor sits just after each letter
    const startX = L[0].offsetLeft

    // When each key is struck.
    const at: number[] = []
    let k = START
    for (let i = 0; i < NAME.length; i++) { k += GAPS[i] ?? 250; at.push(k) }
    const typed = at[at.length - 1]
    const backAt = typed + HOLD
    const glideAt = backAt + BACK
    const end = glideAt + GLIDE_MS

    // Where the cursor is: it jumps a letter on each key, as a cursor does.
    const caretX = (t: number) => { let x = startX; for (let i = 0; i < at.length; i++) if (t >= at[i]) x = edge[i]; return x }

    // The camera: where it looks (in the hand's own pixels), how close, how tilted. It drifts after
    // the cursor through a slow follow filter (computed over the plan, so any moment is the same on
    // every run), stays level, and eases out; then it pulls back to the whole name; then it glides
    // down to rest, where the hand sits exactly on the heading.
    const width = edge[edge.length - 1] - startX, height = inner.height
    const s0 = Math.min((W * (W < 700 ? 0.82 : 0.56)) / width, (H * 0.36) / height, 4.4)
    const STEP = 8, follow: number[] = []
    let f = startX
    for (let s = 0; s <= backAt + 400; s += STEP) { f += (caretX(s) - f) * (1 - Math.exp(-STEP / 520)); follow.push(f) }
    const chase = (t: number) => {
      const e = smooth((t - START) / (typed - START + 300))
      return { x: follow[Math.min(follow.length - 1, Math.max(0, Math.floor(t / STEP)))], y: midY, s: s0 * lerp(ZOOM[0], ZOOM[1], e), r: lerp(TILT[0], TILT[1], e) }
    }
    const whole = { x: startX + width / 2, y: midY, s: s0, r: 0 }
    const rest = { x: C.x - handLeft, y: C.y - handTop, s: 1, r: 0 }
    type Cam = typeof whole
    const mix = (a: Cam, b: Cam, q: number): Cam => ({ x: lerp(a.x, b.x, q), y: lerp(a.y, b.y, q), s: Math.exp(lerp(Math.log(a.s), Math.log(b.s), q)), r: lerp(a.r, b.r, q) })
    const cam = (t: number) =>
      t < backAt ? chase(t)
        : t < glideAt ? mix(chase(t), whole, inOut((t - backAt) / BACK))
          : mix(whole, rest, inOut((t - glideAt) / GLIDE_MS))

    // The sound of it, scheduled once from the same plan.
    const hold = Number(new URLSearchParams(window.location.search).get("intro-at"))
    const sfx = hold > 0 ? null : typewriter()
    keys.current = sfx
    if (sfx) {
      at.forEach((a, i) => sfx.key(a, i))
      sfx.bell(typed + 260)
      sfx.whoosh(glideAt, GLIDE_MS)
    }

    let left = false
    const draw = (t: number) => {
      const c = cam(t)
      const cos = Math.cos((c.r * Math.PI) / 180) * c.s, sin = Math.sin((c.r * Math.PI) / 180) * c.s
      const X = C.x - handLeft - (cos * c.x - sin * c.y), Y = C.y - handTop - (sin * c.x + cos * c.y)
      el.style.transform = `matrix(${cos}, ${sin}, ${-sin}, ${cos}, ${X}, ${Y})`

      // each letter strikes in: a small press down and a flash of light that fades
      L.forEach((l, i) => {
        const p = (t - at[i]) / STRIKE
        if (p < 0) { l.style.opacity = "0"; return }
        const q = easeOut(p)
        l.style.opacity = "1"
        l.style.transform = p >= 1 ? "" : `translateY(${(-0.08 * (1 - q)).toFixed(4)}em) scale(${(1 + 0.12 * (1 - q)).toFixed(4)})`
        const glow = clamp01(1 - (t - at[i]) / 700)
        l.style.textShadow = glow > 0 ? `0 0 ${(0.35 * glow).toFixed(3)}em color-mix(in srgb, var(--xp-lamp) ${Math.round(70 * glow)}%, transparent)` : ""
      })

      // the cursor: solid while typing, blinking when it waits, gone once the camera heads down
      const x = caretX(t)
      const busy = t >= at[0] && t < typed + 380
      const on = busy || Math.floor(t / BLINK) % 2 === 0
      cur.style.transform = `translateX(${x}px)`
      cur.style.opacity = t > glideAt ? "0" : on ? "1" : "0"

      // a soft light that follows the cursor
      const sx = handLeft + cos * x - sin * midY + X, sy = handTop + sin * x + cos * midY + Y
      wrap.style.setProperty("--nx", `${sx}px`)
      wrap.style.setProperty("--ny", `${sy}px`)

      if (!left && t >= glideAt) { left = true; document.documentElement.classList.remove("is-intro"); setPhase("leave") }
    }

    if (hold > 0) { draw(hold); return }
    const t0 = performance.now()
    const frame = (now: number) => {
      if (done.current) return
      const t = now - t0
      draw(t)
      if (t >= end) endRef.current(false)
      else raf.current = requestAnimationFrame(frame)
    }
    raf.current = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf.current)
  }, [box])

  if (phase === "gone") return null
  return (
    <div ref={root} className={`xp-write ${phase === "leave" ? "is-leaving" : ""}`} aria-hidden="true">
      <i className="xp-write-bar is-top" />
      <i className="xp-write-bar is-bottom" />
      {box && (
        <div ref={hand} className="xp-write-hand" style={{ left: box.left, top: box.top, fontSize: box.font }}>
          <TypedName className="xp-name-type" letterRef={(i, el) => { letters.current[i] = el }} />
          <i ref={caret} className="xp-write-caret" />
        </div>
      )}
    </div>
  )
}
