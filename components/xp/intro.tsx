"use client"

import { useEffect, useRef, useState } from "react"
import { DOT_R, MARKS, Signature, VB } from "@/components/xp/signature"
import { chalkboard } from "@/components/xp/sound"

// The opening: my name, written in cursive, filmed. About five seconds.
//
// The pen writes "Rithwik" in one joined line. It moves like a hand: quick along the straights,
// slowing into loops and almost stopping at the sharp turns, and the chalk you hear follows it
// (louder and brighter when it's fast, nearly silent at a turn, a scratch at each corner). A camera
// starts close on the nib, tilted a little, and chases it along the word, easing out as it goes.
// When the word is done the pen lifts and goes back to dot the i's and cross the t while the camera
// pulls back to show the whole name; then it glides down into "Hi, I'm Rithwik" and lands exactly
// on the heading's own drawing, the bars and the dark lifting as it does.
//
// Everything is computed from one clock, so any moment can be drawn on its own: ?intro-at=<ms>
// holds that moment, for tuning. Once per visit, homepage only. Any key, click or scroll finishes
// it at once; never shown with reduced motion (the inline script in the layout decides before the
// first paint).

const START = 280 // the pen touches down
const BODY_MS = 3000 // the joined word
const BACK = 200 // the pen lifts and goes back for the dots and the cross
const DOT_MS = 150
const CROSS_MS = 200
const HOP = 130 // the pen moving between them, in the air
const GLIDE_MS = 1050 // down into the heading
const SETTLE = 250 // the handover to the heading's signature
const ZOOM = [2.15, 1.2] // how close the camera is, as a multiple of the overview, at the start and end of the word
const TILT = [-4.5, -1] // degrees

type Box = { left: number; top: number; width: number; height: number }
type Pt = { x: number; y: number }

const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const smooth = (t: number) => { t = clamp01(t); return t * t * (3 - 2 * t) }
const inOut = (t: number) => { t = clamp01(t); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2 }
const pop = (t: number) => { t = clamp01(t); const c = 2.4; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2) }

// Mounted once in the layout. "Watch the intro again" (in the command menu) asks for a fresh run
// in place, without reloading, so the click that asked for it also lets the chalk be heard.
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

// The pen's path through the joined word, timed like a hand: speed falls with curvature.
function timeBody(body: SVGPathElement) {
  const L = body.getTotalLength()
  const n = Math.max(8, Math.ceil(L / 1.5))
  const ds = L / n
  const P: Pt[] = []
  for (let i = 0; i <= n; i++) { const p = body.getPointAtLength(i * ds); P.push({ x: p.x, y: p.y }) }
  const ang = (i: number) => { const a = P[Math.max(0, Math.min(n - 1, i))], b = P[Math.max(1, Math.min(n, i + 1))]; return Math.atan2(b.y - a.y, b.x - a.x) }
  const raw: number[] = []
  for (let i = 0; i <= n; i++) {
    let d = ang(i + 3) - ang(i - 3)
    while (d > Math.PI) d -= 2 * Math.PI
    while (d < -Math.PI) d += 2 * Math.PI
    raw.push(Math.max(0.07, 1 / (1 + 26 * Math.abs(d / (6 * ds)))))
  }
  const v = raw.map((_, i) => { let s = 0, c = 0; for (let j = i - 5; j <= i + 5; j++) if (j >= 0 && j <= n) { s += raw[j]; c++ } return s / c })
  for (let i = 0; i <= n; i++) v[i] *= Math.min(1, 0.3 + i / (n * 0.05)) // the first touch, gentle
  const T = [0]
  for (let i = 1; i <= n; i++) T.push(T[i - 1] + ds / ((v[i - 1] + v[i]) / 2))
  const k = BODY_MS / T[n]
  for (let i = 0; i <= n; i++) T[i] *= k
  const top = Math.max(...v)
  return { L, n, ds, P, T, v: v.map((x) => x / top) }
}

function Run() {
  const [phase, setPhase] = useState<"play" | "leave" | "gone">("play")
  const [box, setBox] = useState<Box | null>(null)
  const marks = useRef<(SVGPathElement | SVGCircleElement | null)[]>([])
  const hand = useRef<HTMLDivElement>(null)
  const root = useRef<HTMLDivElement>(null)
  const nib = useRef<HTMLDivElement>(null)
  const dust = useRef<HTMLCanvasElement>(null)
  const done = useRef(false)
  const endRef = useRef<(fast: boolean) => void>(() => {})
  const chalk = useRef<ReturnType<typeof chalkboard>>(null)
  const raf = useRef(0)

  useEffect(() => {
    const html = document.documentElement
    const forced = new URLSearchParams(window.location.search).has("intro-at")
    if (html.dataset.intro === "off" && !forced) { setPhase("gone"); return }
    if (forced) { delete html.dataset.intro; html.classList.add("is-intro") }
    const target = document.querySelector<SVGSVGElement>(".xp-hero h1 .xp-name-sig")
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
      if (fast) { root.current?.classList.add("is-skip"); chalk.current?.stop() }
      setPhase("leave")
      timer = window.setTimeout(() => setPhase("gone"), fast ? 500 : SETTLE + 60)
    }

    // The heading's signature is where the handwriting has to land, exactly.
    document.fonts.ready.then(() => {
      if (!alive) return
      const r = target.getBoundingClientRect()
      setBox({ left: r.left, top: r.top, width: r.width, height: r.height })
    })

    const skip = () => endRef.current(true)
    const onKey = (e: KeyboardEvent) => { if (!e.metaKey && !e.ctrlKey) skip() }
    const onHide = () => { if (document.hidden) chalk.current?.stop() } // the picture catches up on its own clock; the sound would not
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
      chalk.current?.stop()
    }
  }, [])

  // Plan the whole shot from the measured strokes, then play it on one clock.
  useEffect(() => {
    const el = hand.current, wrap = root.current
    const body = marks.current[0]
    if (!box || !el || !wrap || !(body instanceof SVGPathElement)) return
    const svg = el.querySelector("svg")!
    const W = window.innerWidth, H = window.innerHeight
    const C = { x: W / 2, y: H * 0.47 }
    const k = box.width / VB.w
    const local = (p: Pt) => ({ x: (p.x - VB.x) * k, y: (p.y - VB.y) * k })

    const B = timeBody(body)
    const bodyEnd = START + BODY_MS
    const penBody = (t: number) => {
      const u = t - START
      if (u <= 0) return { p: B.P[0], len: 0, v: 0 }
      if (u >= B.T[B.n]) return { p: B.P[B.n], len: B.L, v: 0 }
      let lo = 0, hi = B.n
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (B.T[m] <= u) lo = m; else hi = m }
      const f = (u - B.T[lo]) / (B.T[hi] - B.T[lo])
      return { p: { x: lerp(B.P[lo].x, B.P[hi].x, f), y: lerp(B.P[lo].y, B.P[hi].y, f) }, len: (lo + f) * B.ds, v: lerp(B.v[lo], B.v[hi], f) }
    }

    // The marks that come after the word: dots and the cross, with the pen travelling between.
    type After = { i: number; at: number; dur: number; a: Pt; b: Pt; dot: boolean }
    const after: After[] = []
    let t = bodyEnd + BACK
    for (let i = 1; i < MARKS.length; i++) {
      const m = MARKS[i], node = marks.current[i]
      if (!node) continue
      if ("dot" in m) after.push({ i, at: t, dur: DOT_MS, a: { x: m.dot[0], y: m.dot[1] }, b: { x: m.dot[0], y: m.dot[1] }, dot: true })
      else { const p = node as SVGPathElement, l = p.getTotalLength(), a = p.getPointAtLength(0), b = p.getPointAtLength(l); after.push({ i, at: t, dur: CROSS_MS, a: { x: a.x, y: a.y }, b: { x: b.x, y: b.y }, dot: false }) }
      t += after[after.length - 1].dur + HOP
    }
    const glideAt = t - HOP + 120
    const end = glideAt + GLIDE_MS

    // Where the nib is, whether it's touching, and how fast it's going.
    const penAt = (t: number): { p: Pt; down: boolean; v: number } => {
      if (t <= bodyEnd) { const b = penBody(t); return { p: b.p, down: t >= START, v: b.v } }
      let from = B.P[B.n], from_t = bodyEnd
      for (const m of after) {
        if (t < m.at) return { p: { x: lerp(from.x, m.a.x, inOut((t - from_t) / (m.at - from_t))), y: lerp(from.y, m.a.y, inOut((t - from_t) / (m.at - from_t))) }, down: false, v: 0 }
        if (t <= m.at + m.dur) { const q = m.dot ? 0 : inOut((t - m.at) / m.dur); return { p: { x: lerp(m.a.x, m.b.x, q), y: lerp(m.a.y, m.b.y, q) }, down: true, v: m.dot ? 0 : 0.8 } }
        from = m.b; from_t = m.at + m.dur
      }
      return { p: from, down: false, v: 0 }
    }

    // The camera: where it looks (in the hand's own pixels), how close, how tilted. While the word
    // is written it chases the nib with a little lag (a follow filter over the planned path, so any
    // moment is the same on every run), keeps mostly level, and eases out; then it pulls back to
    // the whole name; then it glides down to rest, where the hand sits exactly on the heading.
    const s0 = Math.min((W * (W < 700 ? 0.86 : 0.62)) / box.width, (H * 0.42) / box.height, 4.6)
    const ys = B.P.map((p) => p.y), midY = local({ x: 0, y: (Math.min(...ys) + Math.max(...ys)) / 2 }).y
    const xs = B.P.map((p) => p.x), midX = local({ x: (Math.min(...xs) + Math.max(...xs)) / 2, y: 0 }).x
    const STEP = 8, follow: Pt[] = []
    let f = local(B.P[0])
    for (let s = 0; s <= bodyEnd + 2000; s += STEP) {
      const p = local(penAt(Math.min(s, bodyEnd)).p), a = 1 - Math.exp(-STEP / 240)
      f = { x: f.x + (p.x - f.x) * a, y: f.y + (p.y - f.y) * a }
      follow.push(f)
    }
    const chase = (t: number) => {
      const fi = Math.min(follow.length - 1, Math.max(0, Math.floor(t / STEP)))
      const e = smooth((t - START) / BODY_MS)
      return { x: follow[fi].x, y: lerp(follow[fi].y, midY, 0.6), s: s0 * lerp(ZOOM[0], ZOOM[1], e), r: lerp(TILT[0], TILT[1], e) }
    }
    const whole = { x: midX, y: midY, s: s0, r: 0 }
    const rest = { x: C.x - box.left, y: C.y - box.top, s: 1, r: 0 }
    type Cam = typeof whole
    const mix = (a: Cam, b: Cam, q: number): Cam => ({ x: lerp(a.x, b.x, q), y: lerp(a.y, b.y, q), s: Math.exp(lerp(Math.log(a.s), Math.log(b.s), q)), r: lerp(a.r, b.r, q) })
    const cam = (t: number) =>
      t < bodyEnd ? chase(t)
        : t < glideAt ? mix(chase(t), whole, smooth((t - bodyEnd) / (glideAt - bodyEnd - 60)))
          : mix(whole, rest, inOut((t - glideAt) / GLIDE_MS))

    // The sound of it, scheduled once from the same plan.
    const hold = Number(new URLSearchParams(window.location.search).get("intro-at"))
    const sfx = hold > 0 ? null : chalkboard()
    chalk.current = sfx
    if (sfx) {
      const line: { at: number; v: number }[] = []
      for (let s = START; s <= bodyEnd; s += 22) line.push({ at: s, v: penBody(s).v })
      sfx.line(line)
      // a little scratch where the pen nearly stops and turns (the bottoms of the w, the k's kick)
      for (let i = 3; i < line.length - 3; i++) {
        const v = line[i].v, near = line.slice(i - 2, i + 3).map((p) => p.v)
        if (v === Math.min(...near) && Math.min(line[i - 3].v, line[i + 3].v) - v > 0.18) sfx.stroke(line[i].at, 30)
      }
      for (const m of after) { if (m.dot) sfx.dot(m.at); else sfx.stroke(m.at, m.dur) }
      sfx.whoosh(glideAt, GLIDE_MS)
    }

    // Chalk dust, in screen pixels.
    const cv = dust.current, dpr = Math.min(2, window.devicePixelRatio || 1)
    const g = cv?.getContext("2d") ?? null
    if (cv) { cv.width = W * dpr; cv.height = H * dpr }
    const lamp = getComputedStyle(wrap).getPropertyValue("--xp-lamp").trim() || "#e8b867"
    type Speck = { x: number; y: number; vx: number; vy: number; r: number; born: number }
    let specks: Speck[] = []

    const nodes = marks.current
    let last = 0, left = false
    const draw = (t: number) => {
      const c = cam(t)
      const cos = Math.cos((c.r * Math.PI) / 180) * c.s, sin = Math.sin((c.r * Math.PI) / 180) * c.s
      const X = C.x - box.left - (cos * c.x - sin * c.y), Y = C.y - box.top - (sin * c.x + cos * c.y)
      el.style.transform = `matrix(${cos}, ${sin}, ${-sin}, ${cos}, ${X}, ${Y})`
      const screen = (p: Pt) => { const q = local(p); return { x: box.left + cos * q.x - sin * q.y + X, y: box.top + sin * q.x + cos * q.y + Y } }

      // the nib keeps a steadier width on screen than the zoom would give it, and lands at 10
      const sw = 10 * Math.pow(c.s, -0.45)
      svg.style.setProperty("--sw", `${sw}`)
      const b = penBody(t)
      body.style.strokeDashoffset = `${1 - b.len / B.L}`
      for (const m of after) {
        const node = nodes[m.i]
        if (!node) continue
        const q = clamp01((t - m.at) / m.dur)
        if (m.dot) { node.setAttribute("r", `${DOT_R * (sw / 10)}`); node.style.transform = `scale(${t < m.at ? 0 : pop(q)})` }
        else node.style.strokeDashoffset = `${1 - inOut(q)}`
      }

      // the nib, and a little light that follows it
      const pen = penAt(t), at = screen(pen.p)
      const px = sw * k * c.s
      const on = t < START - 120 || t > glideAt + 150 ? 0 : pen.down ? 1 : 0.35
      if (nib.current) {
        nib.current.style.transform = `translate(${at.x}px, ${at.y}px) scale(${Math.max(0.6, px / 10) * (pen.down ? 1 : 0.7)})`
        nib.current.style.opacity = `${on}`
      }
      wrap.style.setProperty("--nx", `${at.x}px`)
      wrap.style.setProperty("--ny", `${at.y}px`)

      if (g && cv) {
        const dt = Math.min(50, t - last)
        if (pen.down && pen.v > 0.25 && hold <= 0 && specks.length < 80 && Math.random() < pen.v * dt * 0.05)
          specks.push({ x: at.x, y: at.y, vx: (Math.random() - 0.5) * 60, vy: -20 - Math.random() * 40, r: (0.6 + Math.random()) * Math.max(1, px / 9), born: t })
        g.setTransform(dpr, 0, 0, dpr, 0, 0)
        g.clearRect(0, 0, W, H)
        g.fillStyle = lamp
        specks = specks.filter((s) => t - s.born < 750)
        for (const s of specks) {
          const age = (t - s.born) / 1000
          s.vy += 420 * (dt / 1000)
          s.x += s.vx * (dt / 1000); s.y += s.vy * (dt / 1000)
          g.globalAlpha = 0.55 * (1 - age / 0.75)
          g.beginPath(); g.arc(s.x, s.y, s.r, 0, Math.PI * 2); g.fill()
        }
      }
      last = t

      if (!left && t >= glideAt) { left = true; document.documentElement.classList.remove("is-intro"); setPhase("leave") }
    }

    if (hold > 0) { draw(hold); return }
    el.classList.add("is-go")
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
      <canvas ref={dust} className="xp-write-dust" />
      {box && (
        <div ref={hand} className="xp-write-hand" style={{ left: box.left, top: box.top, width: box.width, height: box.height }}>
          <Signature className="xp-write-sig" pathRef={(i, el) => { marks.current[i] = el }} />
        </div>
      )}
      <div ref={nib} className="xp-write-nib" />
    </div>
  )
}
