"use client"

import { useEffect, useRef, useState } from "react"
import { TypedName } from "@/components/xp/typed-name"
import { ink } from "@/components/xp/sound"

// The opening, kept quiet: an R in the dark, in the heading's own italic. Almost at once it starts
// moving down to its place in "Hi, I'm Rithwik", and "ithwik" is typed in after it a letter at a
// time over the same move, so the k arrives as the word lands, exactly on the heading's own
// letters, while the dark lifts. About two and a half seconds.
//
// Computed from one clock, so any moment can be drawn on its own: ?intro-at=<ms> holds that
// moment, for tuning. Once per visit, homepage only. Any key, click or scroll finishes it at once;
// never shown with reduced motion (the inline script in the layout decides before the first paint).

const FADE = 350 // the R appearing
const MOVE_AT = 450 // the R starts towards the heading, and the typing starts with it
const MOVE_MS = 1900
const LETTER = 220 // one letter fading in
const EACH = (MOVE_MS - LETTER - 120) / 5 // "ithwik" spread over the move, the k landing with it
const SETTLE = 250 // the handover to the heading's letters

type Box = { left: number; top: number; font: React.CSSProperties }

const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const inOut = (t: number) => { t = clamp01(t); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2 }

// Mounted once in the layout. "Watch the intro again" (in the command menu) asks for a fresh run
// in place, without reloading, so the click that asked for it also lets its sound be heard.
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
  const root = useRef<HTMLDivElement>(null)
  const done = useRef(false)
  const endRef = useRef<(fast: boolean) => void>(() => {})
  const sound = useRef<ReturnType<typeof ink>>(null)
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
      if (fast) { root.current?.classList.add("is-skip"); sound.current?.stop() }
      setPhase("leave")
      timer = window.setTimeout(() => setPhase("gone"), fast ? 500 : SETTLE + 60)
    }

    // The heading's letters are where the name has to land, exactly, in exactly its type.
    document.fonts.ready.then(() => {
      if (!alive) return
      const r = target.getBoundingClientRect(), cs = getComputedStyle(target)
      setBox({ left: r.left, top: r.top, font: { fontFamily: cs.fontFamily, fontSize: cs.fontSize, fontStyle: cs.fontStyle, fontWeight: cs.fontWeight, letterSpacing: cs.letterSpacing } })
    })

    const skip = () => endRef.current(true)
    const onKey = (e: KeyboardEvent) => { if (!e.metaKey && !e.ctrlKey) skip() }
    const onHide = () => { if (document.hidden) sound.current?.stop() } // the picture catches up on its own clock; the sound would not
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
      sound.current?.stop()
    }
  }, [])

  useEffect(() => {
    const el = hand.current
    if (!box || !el || letters.current.some((l) => !l)) return
    const L = letters.current as HTMLSpanElement[]

    // Line the copy up with the heading's letters to the pixel, before anything moves.
    const inner = el.firstElementChild!.getBoundingClientRect()
    const handLeft = box.left + (box.left - inner.left), handTop = box.top + (box.top - inner.top)
    el.style.left = `${handLeft}px`
    el.style.top = `${handTop}px`

    // The R alone, large and centred; then the whole word at rest on the heading.
    const W = window.innerWidth || document.documentElement.clientWidth, H = window.innerHeight || document.documentElement.clientHeight
    const r = L[0].getBoundingClientRect()
    const R = { x: r.left - handLeft + r.width / 2, y: r.top - handTop + r.height / 2 }
    const s0 = Math.min((H * 0.34) / r.height, (W * 0.42) / r.width, 6)
    const C = { x: W / 2, y: H * 0.46 }
    const rest = { x: C.x - handLeft, y: C.y - handTop }

    const at = L.map((_, i) => (i === 0 ? 0 : MOVE_AT + (i - 1) * EACH))
    const end = Math.max(MOVE_AT + MOVE_MS, at[at.length - 1] + LETTER)

    const hold = Number(new URLSearchParams(window.location.search).get("intro-at"))
    const sfx = hold > 0 ? null : ink()
    sound.current = sfx
    at.forEach((a, i) => { if (i > 0) sfx?.tap(a, i) })

    let left = false
    const draw = (t: number) => {
      // the camera looks at the R, close, then eases out to the heading where the word belongs
      const q = inOut((t - MOVE_AT) / MOVE_MS)
      const s = Math.exp(lerp(Math.log(s0), 0, q))
      const lx = lerp(R.x, rest.x, q), ly = lerp(R.y, rest.y, q)
      el.style.transform = `translate(${C.x - handLeft - lx * s}px, ${C.y - handTop - ly * s}px) scale(${s})`
      L.forEach((l, i) => { l.style.opacity = `${i === 0 ? clamp01(t / FADE) : clamp01((t - at[i]) / LETTER)}` })
      if (!left && t >= MOVE_AT) { left = true; document.documentElement.classList.remove("is-intro"); setPhase("leave") }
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
      {box && (
        <div ref={hand} className="xp-write-hand" style={{ left: box.left, top: box.top, ...box.font }}>
          <TypedName className="xp-name-type" letterRef={(i, el) => { letters.current[i] = el }} />
        </div>
      )}
    </div>
  )
}
