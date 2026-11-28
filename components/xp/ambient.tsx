"use client"

import { useRef, useEffect, useState } from "react"
import { usePathname } from "next/navigation"
import { currentPalette } from "@/components/xp/palette"

// The room: a still light from above, a vignette and film grain. Plus a few quiet details for
// people who wander: X shows how things were built, the tab speaks when you leave, and the
// console keeps a case file.
export function toast(message: string) {
  window.dispatchEvent(new CustomEvent("xp:toast", { detail: message }))
}

const SHORTCUTS = [
  ["⌘ / Ctrl + K", "Jump anywhere: projects, résumé, email"],
  ["B", "The 30-second version"],
  ["X", "Show how each part of the site was built"],
  ["?", "This card"],
  ["← →", "Step through experience, figures and the demo"],
  ["Esc", "Close the résumé or a figure"],
  ["⌘ / Ctrl + P", "Print the résumé, wherever you are"],
  ["g g  /  G", "Top of the page / the very end"],
]

// Our own eased scroll: native smooth scrolling isn't reliable everywhere, and the target can move
// while sections reveal on the way, so the destination is re-read every frame.
function glide(target: () => number, ms = 1100) {
  const html = document.documentElement
  const from = window.scrollY, start = performance.now()
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches
  html.style.scrollBehavior = "auto"
  const step = (now: number) => {
    const t = reduce ? 1 : Math.min(1, (now - start) / ms)
    const ease = 1 - Math.pow(1 - t, 3)
    window.scrollTo(0, from + (target() - from) * ease)
    if (t < 1) requestAnimationFrame(step)
    else html.style.scrollBehavior = ""
  }
  requestAnimationFrame(step)
}

export function Ambient() {
  const [note, setNote] = useState<string | null>(null)
  const [help, setHelp] = useState(false)
  const [fog, setFog] = useState(false)

  useEffect(() => {
    let typed = ""
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (event.metaKey || event.ctrlKey || event.altKey || target?.closest?.("input, textarea, [contenteditable]")) return
      const key = event.key.toLowerCase()
      if (key === "x") toggleCloser()
      if (event.key === "?") setHelp((v) => !v)
      if (event.key === "Escape") setHelp(false)
      // Typing "fog" anywhere lets the fog roll in for a moment; "hire" heads for the contact section.
      typed = (typed + key).slice(-4)
      if (typed.endsWith("fog")) { setFog(true); window.setTimeout(() => setFog(false), 3200); toast("Fog of war, briefly. My chess bot lives like this.") }
      if (typed === "hire") {
        const contact = document.getElementById("contact")
        if (contact) { glide(() => window.scrollY + contact.getBoundingClientRect().top); toast("Good instinct. This is the part with my email.") }
        else toast("Good instinct. My email is on the home page, at the very end.")
      }
      // Vim motions: gg to the top, G to the bottom.
      if (event.key === "G") { jumped = true; glide(() => document.documentElement.scrollHeight - window.innerHeight); toast("G. Straight to the credits.") }
      else if (key === "g") {
        if (performance.now() - lastG < 450) { glide(() => 0); toast("gg. Back to the top."); lastG = 0 }
        else lastG = performance.now()
      }
    }
    let lastG = 0, jumped = false
    window.addEventListener("keydown", onKey)

    let toastTimer = 0
    const onToast = (event: Event) => {
      setNote((event as CustomEvent<string>).detail)
      window.clearTimeout(toastTimer)
      toastTimer = window.setTimeout(() => setNote(null), 3400)
    }
    window.addEventListener("xp:toast", onToast)

    // Copying straight out of the paper gets a gentle pointer to the proper citation.
    const onCopy = () => {
      const node = document.getSelection()?.anchorNode
      const el = node instanceof HTMLElement ? node : node?.parentElement
      if (el?.closest(".xp-paper")) toast("Copied. The Copy BibTeX button gives you the proper citation.")
    }
    document.addEventListener("copy", onCopy)

    // Selecting the email by hand gets pointed at the button that copies it.
    let selectHinted = 0
    const onSelect = () => {
      if (performance.now() - selectHinted < 15_000 || !document.getSelection()?.toString().includes("@gmail.com")) return
      selectHinted = performance.now()
      toast("The button next to it copies it in one click.")
    }
    document.addEventListener("selectionchange", onSelect)

    // Reaching the very bottom within a few seconds of leaving the top. Back at the top, the clock resets.
    let leftTop = performance.now()
    let sped = false
    let lastY = window.scrollY, lastT = performance.now(), rewound = 0
    const onBottom = () => {
      const y = window.scrollY, t = performance.now()
      // Scrolling back up fast from deep in the page: the film rewinds for a moment.
      const speed = (lastY - y) / Math.max(1, t - lastT)
      if (speed > 6 && y > 600 && t - rewound > 12_000) {
        rewound = t
        document.documentElement.classList.add("is-rewinding")
        window.setTimeout(() => document.documentElement.classList.remove("is-rewinding"), 900)
        toast("Rewinding.")
      }
      lastY = y; lastT = t
      if (y > window.innerHeight * 0.4) document.querySelector<HTMLElement>(".xp-light")?.style.setProperty("--lamp", "0")
      if (y < 200) { leftTop = t; sped = false; jumped = false; return }
      if (sped || jumped || location.pathname !== "/") return
      if (window.innerHeight + y < document.documentElement.scrollHeight - 4) return
      sped = true
      if (t - leftTop < 8000) toast("Speedrun. The good parts were in the middle.")
    }

    // The eye in the navigation watches the pointer; the hero lamp follows it too.
    let eyeFrame = 0
    const onPointer = (event: PointerEvent) => {
      if (eyeFrame) return
      eyeFrame = requestAnimationFrame(() => {
        eyeFrame = 0
        const eye = document.querySelector<HTMLElement>(".xp-eye")
        if (eye) {
          const r = eye.getBoundingClientRect()
          const dx = event.clientX - (r.left + r.width / 2), dy = event.clientY - (r.top + r.height / 2)
          const d = Math.max(1, Math.hypot(dx, dy))
          eye.style.setProperty("--ex", `${(dx / d) * Math.min(3.5, d / 40)}px`)
          eye.style.setProperty("--ey", `${(dy / d) * Math.min(2, d / 60)}px`)
        }
        // The lamp only lights while the hero fills most of the screen and the pointer isn't on the nav.
        const light = document.querySelector<HTMLElement>(".xp-light")
        const hero = document.querySelector<HTMLElement>(".xp-hero")
        if (light) {
          const on = hero && hero.getBoundingClientRect().bottom > window.innerHeight * 0.6 && event.clientY > 80
          light.style.setProperty("--mx", `${event.clientX}px`)
          light.style.setProperty("--my", `${event.clientY}px`)
          light.style.setProperty("--lamp", on ? "1" : "0")
        }
      })
    }
    window.addEventListener("pointermove", onPointer, { passive: true })

    // First visit only: once the opening has played, a whisper that there's more than meets the eye.
    let whisper = 0
    try {
      if (!sessionStorage.getItem("whispered")) {
        sessionStorage.setItem("whispered", "1")
        if (!window.matchMedia("(max-width: 760px), (pointer: coarse)").matches) whisper = window.setTimeout(() => toast("Press ? at any time. Not everything here is on the surface."), 7000)
      }
    } catch { /* no storage, no whisper */ }
    window.addEventListener("scroll", onBottom, { passive: true })

    // Leave the page alone for a minute and the eye in the navigation blinks.
    let idle = 0
    const blink = () => {
      document.documentElement.classList.add("is-blinking")
      window.setTimeout(() => document.documentElement.classList.remove("is-blinking"), 1400)
      idle = window.setTimeout(blink, 12_000)
    }
    const resetIdle = () => { window.clearTimeout(idle); idle = window.setTimeout(blink, 12_000) }
    resetIdle()
    window.addEventListener("pointermove", resetIdle, { passive: true })
    window.addEventListener("scroll", resetIdle, { passive: true })

    // A small object for people who poke around in the console.
    Object.defineProperty(window, "rithwik", {
      configurable: true,
      value: Object.freeze({
        email: "sairithwikreddy.chirra@gmail.com",
        github: "https://github.com/imrithwik1908",
        looking_for: "ML engineering and data science roles",
        resume: () => { window.dispatchEvent(new Event("resume:open")); return "Opening it on the page." },
        hint: () => "Try typing fog, or hire. Vim users: gg and G. Then wait at the very end of the page.",
      }),
    })

    let title = document.title
    const onVisibility = () => {
      if (document.hidden) {
        title = document.title
        document.title = "[1]+ Stopped — fg to resume"
      } else document.title = title
    }
    document.addEventListener("visibilitychange", onVisibility)

    console.info(
      "%cHi, fellow console reader.%c\nThis site is Next.js with no animation libraries, no trackers and no cookies.\nEvery number on it comes from a repository, a notebook output or my résumé.\n\nA few things are hidden. One answers to a single key, one waits until the credits\nhave rolled, one lives past the edge of the map, and Cmd/Ctrl+P does something useful.\nOr just type: rithwik",
      "font: 600 14px/1.8 Georgia, serif; color: #f4b76a",
      "font: 12px/1.6 ui-monospace, monospace; color: #a7adbd",
    )

    return () => {
      window.removeEventListener("keydown", onKey)
      window.removeEventListener("xp:toast", onToast)
      document.removeEventListener("copy", onCopy)
      document.removeEventListener("selectionchange", onSelect)
      window.removeEventListener("pointermove", onPointer)
      cancelAnimationFrame(eyeFrame)
      window.clearTimeout(whisper)
      window.removeEventListener("scroll", onBottom)
      window.removeEventListener("pointermove", resetIdle)
      window.removeEventListener("scroll", resetIdle)
      window.clearTimeout(idle)
      window.clearTimeout(toastTimer)
      document.removeEventListener("visibilitychange", onVisibility)
    }
  }, [])

  return (
    <>
      <div className="xp-light" aria-hidden="true">
        <b />
        <Stars />
        {/* Dust in the light from above: a dozen motes drifting slowly; one glints now and then. */}
        {MOTES.map(([x, y, size, dur, delay], i) => (
          <i key={i} className={i === 4 ? "is-glint" : undefined} style={{ left: `${x}%`, top: `${y}%`, width: size, height: size, animationDuration: `${dur}s`, animationDelay: `-${delay}s` }} />
        ))}
      </div>
      <div className="xp-grain" aria-hidden="true" />
      <Timecode />
      <Cursor />
      <Rocket />
      <div className={`xp-fog-roll ${fog ? "is-on" : ""}`} aria-hidden="true" />
      <p className={`xp-toast ${note ? "is-on" : ""}`} role="status" aria-live="polite">{note}</p>
      {help && (
        <div className="xp-help" role="dialog" aria-label="Keyboard shortcuts">
          <p className="xp-help-title">Keyboard</p>
          <dl>{SHORTCUTS.map(([k, v]) => <div key={k}><dt><kbd>{k}</kbd></dt><dd>{v}</dd></div>)}</dl>
          <p className="xp-help-foot">A few words do things if you type them. One is three letters and lives in the 404 page; one is what you&apos;d say to a candidate. Press ? or Esc to close.</p>
        </div>
      )}
    </>
  )
}

// A projector's timecode in the corner: time since you arrived, shown only while the film is moving.
function Timecode() {
  const [shown, setShown] = useState(false)
  const [text, setText] = useState("")
  useEffect(() => {
    const start = performance.now()
    let hide = 0
    const onScroll = () => {
      const t = Math.floor((performance.now() - start) / 1000)
      const pad = (n: number) => String(n).padStart(2, "0")
      const reel = Math.min(99, Math.floor((window.scrollY / Math.max(1, document.documentElement.scrollHeight - window.innerHeight)) * 100))
      setText(`${pad(Math.floor(t / 3600))}:${pad(Math.floor(t / 60) % 60)}:${pad(t % 60)} · ${pad(reel)}%`)
      setShown(true)
      window.clearTimeout(hide)
      hide = window.setTimeout(() => setShown(false), 1200)
    }
    window.addEventListener("scroll", onScroll, { passive: true })
    return () => { window.removeEventListener("scroll", onScroll); window.clearTimeout(hide) }
  }, [])
  return <p className={`xp-timecode ${shown ? "is-on" : ""}`} aria-hidden="true"><i />{text}</p>
}

// x%, y%, size px, drift seconds, phase seconds. Fixed values so server and client render identically.
const MOTES: [number, number, number, number, number][] = [
  [38, 8, 2.5, 46, 3], [44, 22, 2, 58, 17], [52, 14, 2.5, 52, 29], [57, 30, 1.5, 64, 8], [48, 6, 3, 72, 40],
  [61, 18, 2, 49, 22], [41, 34, 1.5, 61, 12], [55, 40, 2, 55, 33], [47, 26, 1.5, 68, 5], [63, 9, 1.5, 57, 45],
  [36, 20, 2, 63, 26], [59, 28, 2.5, 50, 37], [50, 46, 1.5, 66, 19], [43, 12, 2, 59, 51],
]

export function toggleCloser() {
  const root = document.documentElement
  const on = root.dataset.closer !== "true"
  root.dataset.closer = String(on)
  window.dispatchEvent(new CustomEvent("closer", { detail: on }))
}

// Tempe's local time and whether it is day there, for the small sun/moon details.
export function tempeNow() {
  const date = new Date()
  const time = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone: "America/Phoenix" }).format(date)
  const hour = Number(new Intl.DateTimeFormat("en-US", { hour: "numeric", hour12: false, timeZone: "America/Phoenix" }).format(date)) % 24
  const part = hour < 5 ? "late night" : hour < 12 ? "morning" : hour < 17 ? "afternoon" : hour < 21 ? "evening" : "night"
  return { time, day: hour >= 6 && hour < 19, part }
}

// Deep space: three layers of stars drifting at different speeds, sliding as you scroll and leaning
// slightly toward the pointer. A few twinkle, a shooting star crosses now and then, and the stars
// nearest the pointer join into a faint constellation. Clicks on empty space plant stars of your
// own (see ripple.tsx): clicks close together in time and place join up into a constellation, and
// one of five stars or more gets a name. Each fades within a second or two, so the page stays clear. One canvas, paused when the tab
// is hidden.
const NAMES = ["The Gradient", "Backprop Minor", "The Attention Head", "Overfit Major", "The Loss Curve", "Dropout", "The Learning Rate", "Softmax", "The Validation Set", "Big Batch"]
const LIVE = 1800 // a planted constellation, from its last star to gone (the last second a fade)
const JOIN = 1800 // a click this soon after the last one, and near it, joins the same constellation
type Planted = { pts: { x: number; y: number; born: number }[]; name: string; last: number }

function Stars() {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const ctx = el.getContext("2d")!
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    const fine = window.matchMedia("(pointer: fine)").matches
    let w = 0, h = 0, frame = 0, t = 0
    let rand = 7
    const rnd = () => ((rand = (rand * 16807) % 2147483647) / 2147483647)
    type Star = { x: number; y: number; r: number; z: number; tw: number; tone: number; px: number; py: number }
    let stars: Star[] = []
    const resize = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      w = window.innerWidth; h = window.innerHeight
      el.width = w * dpr; el.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      rand = 7
      const n = Math.round((w * h) / 4800)
      stars = Array.from({ length: n }, () => {
        const z = rnd() < 0.68 ? 0.25 : rnd() < 0.8 ? 0.55 : 1
        return { x: rnd() * w, y: rnd() * h, r: 0.35 + z * 0.9 * rnd() + (z === 1 ? 0.3 : 0), z, tw: rnd() < 0.3 ? rnd() * 6.28 : -1, tone: rnd(), px: 0, py: 0 }
      })
    }
    resize()
    let mx = w / 2, my = h / 2, lx = w / 2, ly = h / 2, near = 0
    const onMove = (e: PointerEvent) => { mx = e.clientX; my = e.clientY; near = 1 }
    const onLeave = () => { near = 0 }
    let shoot: { x: number; y: number; vx: number; vy: number; life: number } | null = null
    let next = 120
    // Warp: on every page change the stars stretch into streaks for a moment, then settle.
    let warp = 0
    const onWarp = () => { if (!still) warp = 1 }
    window.addEventListener("xp-warp", onWarp)
    // When the opening hands over, place stars exactly where the intro's last frame had them, so the
    // dissolve has no seam: the same stars simply carry on, now drifting at the page's own pace.
    const onIntroStars = (e: Event) => {
      const pts = (e as CustomEvent<{ x: number; y: number; r: number }[]>).detail || []
      const ox = (lx - w / 2) / w, oy = (ly - h / 2) / h, sy = window.scrollY
      pts.slice(0, stars.length).forEach((p, i) => {
        const s = stars[i]
        s.x = p.x - (still ? 0 : t * 0.22 * s.z) + ox * 24 * s.z
        s.y = p.y + sy * 0.05 * s.z + oy * 16 * s.z
        s.r = Math.max(0.35, Math.min(1.6, p.r))
      })
    }
    window.addEventListener("xp-intro-stars", onIntroStars)
    let skies: Planted[] = []
    let named = 0
    const serif = getComputedStyle(document.body).getPropertyValue("--font-instrument-serif").trim() || "Georgia"
    const onPlant = (e: Event) => {
      const { x, y } = (e as CustomEvent<{ x: number; y: number }>).detail
      const now = performance.now()
      const cur = skies[skies.length - 1]
      const tip = cur?.pts[cur.pts.length - 1]
      if (cur && tip && now - cur.last < JOIN && Math.hypot(x - tip.x, y - tip.y) < Math.max(360, w * 0.3) && cur.pts.length < 9) {
        cur.pts.push({ x, y, born: now }); cur.last = now
        if (cur.pts.length === 5 && !cur.name) cur.name = NAMES[named++ % NAMES.length]
      } else {
        skies.push({ pts: [{ x, y, born: now }], name: "", last: now })
        if (skies.length > 4) skies.shift()
      }
    }
    window.addEventListener("xp-plant", onPlant)
    const draw = () => {
      frame = requestAnimationFrame(draw)
      if (document.hidden) return
      t += 1 + warp * 30
      warp *= 0.93
      const pal = currentPalette()
      const tones = ["232,236,244", pal.popRgb.replace(/ /g, ""), pal.lampRgb.replace(/ /g, "")]
      lx += (mx - lx) * 0.05; ly += (my - ly) * 0.05
      const ox = (lx - w / 2) / w, oy = (ly - h / 2) / h
      ctx.clearRect(0, 0, w, h)
      const sy = window.scrollY
      for (const s of stars) {
        const x = ((((s.x + (still ? 0 : t * 0.22 * s.z) - ox * 24 * s.z) % w) + w) % w)
        const y = ((((s.y - sy * 0.05 * s.z - oy * 16 * s.z) % h) + h) % h)
        s.px = x; s.py = y
        const a = s.tw < 0 ? 0.32 + s.z * 0.45 : 0.25 + 0.65 * (0.5 + 0.5 * Math.sin(t * 0.05 + s.tw))
        const tone = s.tone < 0.8 ? tones[0] : s.tone < 0.92 ? tones[1] : tones[2]
        if (warp > 0.02) {
          const dx = x - w / 2, dy = y - h / 2, len = warp * warp * 90 * s.z
          const d = Math.hypot(dx, dy) || 1
          ctx.strokeStyle = `rgba(${tone},${Math.min(1, a + warp * 0.4)})`; ctx.lineWidth = s.r * 1.4
          ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (dx / d) * len, y + (dy / d) * len); ctx.stroke()
        } else {
          ctx.fillStyle = `rgba(${tone},${a})`
          ctx.beginPath(); ctx.arc(x, y, s.r, 0, 6.283); ctx.fill()
        }
      }
      // Constellation around the pointer
      if (fine && near) {
        const close = stars.filter((s) => s.z > 0.3 && Math.hypot(s.px - lx, s.py - ly) < 170).slice(0, 9)
        ctx.lineWidth = 0.6
        for (let i = 0; i < close.length; i++) {
          let best: Star | null = null, bd = 1e9
          for (let j = 0; j < close.length; j++) {
            if (i === j) continue
            const d = Math.hypot(close[i].px - close[j].px, close[i].py - close[j].py)
            if (d < bd && d < 130) { bd = d; best = close[j] }
          }
          if (!best) continue
          const fade = 1 - Math.hypot(close[i].px - lx, close[i].py - ly) / 170
          ctx.strokeStyle = `rgba(${tones[2]},${0.35 * fade})`
          ctx.beginPath(); ctx.moveTo(close[i].px, close[i].py); ctx.lineTo(best.px, best.py); ctx.stroke()
        }
      }
      // Constellations planted by clicks: each star flares and settles, each line draws itself
      // from the star before, and a name fades in under a big enough one.
      const now = performance.now()
      skies = skies.filter((k) => now - k.last < LIVE)
      for (const k of skies) {
        const life = Math.min(1, (LIVE - (now - k.last)) / 1000)
        ctx.lineWidth = 0.9
        for (let i = 1; i < k.pts.length; i++) {
          const a = k.pts[i - 1], b = k.pts[i]
          const g = still ? 1 : Math.min(1, (now - b.born) / 450)
          ctx.strokeStyle = `rgba(${tones[2]},${0.45 * life})`
          ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(a.x + (b.x - a.x) * g, a.y + (b.y - a.y) * g); ctx.stroke()
        }
        for (const p of k.pts) {
          const age = now - p.born, flare = still ? 0 : Math.max(0, 1 - age / 600)
          ctx.fillStyle = `rgba(${tones[2]},${0.16 * life})`
          ctx.beginPath(); ctx.arc(p.x, p.y, 7 + flare * 10, 0, 6.283); ctx.fill()
          ctx.fillStyle = `rgba(255,248,236,${0.95 * life})`
          ctx.beginPath(); ctx.arc(p.x, p.y, 1.8 + flare * 1.5, 0, 6.283); ctx.fill()
        }
        if (k.name) {
          const cx = k.pts.reduce((v, p) => v + p.x, 0) / k.pts.length, by = Math.max(...k.pts.map((p) => p.y))
          const born = k.pts[4].born
          ctx.font = `italic 16px ${serif}, Georgia, serif`
          ctx.textAlign = "center"
          ctx.fillStyle = `rgba(${tones[0]},${0.7 * life * Math.min(1, (now - born) / 700)})`
          ctx.fillText(k.name, cx, Math.min(h - 14, by + 28))
        }
      }
      if (still) return
      if (!shoot && --next <= 0) { shoot = { x: w * (0.1 + rnd() * 0.7), y: h * rnd() * 0.4, vx: 7 + rnd() * 4, vy: 2.4 + rnd() * 2, life: 1 }; next = 500 + rnd() * 900 }
      if (shoot) {
        const g = ctx.createLinearGradient(shoot.x, shoot.y, shoot.x - shoot.vx * 14, shoot.y - shoot.vy * 14)
        g.addColorStop(0, `rgba(232,236,244,${0.85 * shoot.life})`); g.addColorStop(1, "rgba(232,236,244,0)")
        ctx.strokeStyle = g; ctx.lineWidth = 1.2
        ctx.beginPath(); ctx.moveTo(shoot.x, shoot.y); ctx.lineTo(shoot.x - shoot.vx * 14, shoot.y - shoot.vy * 14); ctx.stroke()
        shoot.x += shoot.vx; shoot.y += shoot.vy; shoot.life -= 0.018
        if (shoot.life <= 0) shoot = null
      }
    }
    draw()
    window.addEventListener("resize", resize)
    window.addEventListener("pointermove", onMove, { passive: true })
    document.documentElement.addEventListener("pointerleave", onLeave)
    return () => {
      cancelAnimationFrame(frame); window.removeEventListener("resize", resize); window.removeEventListener("xp-warp", onWarp); window.removeEventListener("xp-intro-stars", onIntroStars); window.removeEventListener("xp-plant", onPlant)
      window.removeEventListener("pointermove", onMove); document.documentElement.removeEventListener("pointerleave", onLeave)
    }
  }, [])
  const pathname = usePathname()
  const first = useRef(true)
  useEffect(() => {
    if (first.current) { first.current = false; return }
    window.dispatchEvent(new Event("xp-warp"))
  }, [pathname])
  return <canvas ref={ref} className="xp-stars" />
}

// The cursor: a small star that reads the room. Over a photo it offers to view, over a project to open,
// over the globe to drag, over the email to copy; links get a ring; text gets a slim bar.
// Authors can set data-cursor="Label" on anything. Mouse and trackpad only.
const CURSOR_RULES: [string, string][] = [
  ["[data-cursor]", ""],
  [".xp-globe canvas:not(.is-scrub)", "Drag"],
  [".xp-copy, .xp-nav-copy", "Copy"],
  [".xp-strip a, .pc, a[href^='/projects/']", "Open"],
  [".xp-portrait, .xp-about-photo, .xp-fig-zoom, figure img", "View"],
  ["a[href^='http'], a[href^='mailto']", "Visit"],
]
function Cursor() {
  const dot = useRef<HTMLDivElement>(null)
  const ring = useRef<HTMLDivElement>(null)
  const [label, setLabel] = useState("")
  useEffect(() => {
    if (!window.matchMedia("(pointer: fine)").matches) return
    document.documentElement.classList.add("has-cursor")
    let x = -100, y = -100, rx = -100, ry = -100, frame = 0
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    const move = (e: PointerEvent) => {
      x = e.clientX; y = e.clientY
      const t = e.target as Element | null
      let mode = "", text = ""
      // A button inside a card (Back, How it works, a tab) gets the plain ring, never the card's badge.
      const ctl = t?.closest?.("button, [role=button], summary, input, select")
      if (ctl && !ctl.matches("[data-cursor], .xp-copy, .xp-nav-copy")) mode = "link"
      if (!mode) for (const [sel, name] of CURSOR_RULES) {
        const hit = t?.closest?.(sel)
        if (hit) { mode = "label"; text = name || hit.getAttribute("data-cursor") || ""; break }
      }
      if (!mode && t?.closest?.("a, button, label, summary, [role=button], select, [tabindex='0']")) mode = "link"
      if (!mode && t?.closest?.("p, h1, h2, h3, li, dd, blockquote, input, textarea")) mode = "text"
      const r = ring.current, d = dot.current
      if (r && d) {
        r.dataset.mode = mode; d.dataset.mode = mode
        r.classList.add("is-on"); d.classList.add("is-on")
      }
      setLabel(text)
    }
    const leave = () => { dot.current?.classList.remove("is-on"); ring.current?.classList.remove("is-on") }
    const down = () => ring.current?.classList.add("is-down")
    const up = () => ring.current?.classList.remove("is-down")
    const tick = () => {
      frame = requestAnimationFrame(tick)
      const k = reduce ? 1 : 0.22
      rx += (x - rx) * k; ry += (y - ry) * k
      if (dot.current) dot.current.style.transform = `translate3d(${x}px, ${y}px, 0)`
      if (ring.current) ring.current.style.transform = `translate3d(${rx}px, ${ry}px, 0)`
    }
    tick()
    window.addEventListener("pointermove", move, { passive: true })
    document.documentElement.addEventListener("pointerleave", leave)
    window.addEventListener("pointerdown", down); window.addEventListener("pointerup", up)
    return () => {
      cancelAnimationFrame(frame); document.documentElement.classList.remove("has-cursor")
      window.removeEventListener("pointermove", move); document.documentElement.removeEventListener("pointerleave", leave)
      window.removeEventListener("pointerdown", down); window.removeEventListener("pointerup", up)
    }
  }, [])
  return (
    <>
      <div ref={ring} className="xp-cursor-ring" aria-hidden="true"><span>{label}</span></div>
      <div ref={dot} className="xp-cursor-dot" aria-hidden="true" />
    </>
  )
}

// Back to the top, by rocket. Shows up once you are well down the page; launches when pressed.
function Rocket() {
  const [shown, setShown] = useState(false)
  const [launch, setLaunch] = useState(false)
  useEffect(() => {
    const onScroll = () => setShown(window.scrollY > window.innerHeight * 1.5)
    onScroll()
    window.addEventListener("scroll", onScroll, { passive: true })
    return () => window.removeEventListener("scroll", onScroll)
  }, [])
  const go = () => {
    setLaunch(true)
    window.dispatchEvent(new Event("xp-warp"))
    glide(() => 0, 1000)
    window.setTimeout(() => setLaunch(false), 1400)
  }
  return (
    <button type="button" className={`xp-rocket ${shown ? "is-shown" : ""} ${launch ? "is-launch" : ""}`} onClick={go} aria-label="Back to top" data-cursor="Top" tabIndex={shown ? 0 : -1}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 2c3 2.5 4.5 6 4.5 10.5L14.5 16h-5l-2-3.5C7.5 8 9 4.5 12 2Z" />
        <circle cx="12" cy="9" r="1.7" />
        <path d="M7.5 12.5 5 15.5l2.8.6M16.5 12.5l2.5 3-2.8.6" />
      </svg>
      <i aria-hidden="true" />
    </button>
  )
}
