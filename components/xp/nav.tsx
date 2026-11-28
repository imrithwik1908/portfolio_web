"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useEffect, useRef, useState } from "react"
import { toast, toggleCloser } from "@/components/xp/ambient"
import { CommandButton } from "@/components/xp/command"
import { CopyEmail } from "@/components/xp/copy-email"
import { useGlider } from "@/components/xp/use-glider"
import { PALETTES } from "@/components/xp/palette"
import { setSound, soundOn } from "@/components/xp/sound"

const watched = ["work", "research", "path", "education", "toolkit", "about", "contact"]

const sections = [
  ["work", "Work"],
  ["projects", "Projects"],
  ["path", "Career"],
  ["about", "About"],
  ["contact", "Contact"],
] as const

// The R, written in the three languages of the X-MuTeST research. Rest the pointer on it
// (or keep focus on it) and it slowly turns through English, Telugu and Hindi.
const scripts = ["R", "ర", "र"]

// Sound on or off (clicks, and chalk in the intro). Remembered; also in the command menu.
function SoundToggle() {
  const [on, setOn] = useState(true)
  useEffect(() => {
    setOn(soundOn())
    const sync = (e: Event) => setOn((e as CustomEvent<boolean>).detail)
    window.addEventListener("xp:sound", sync)
    return () => window.removeEventListener("xp:sound", sync)
  }, [])
  return (
    <button type="button" className={`xp-nav-sound ${on ? "" : "is-off"}`} aria-pressed={on} onClick={() => setSound(!on)} title={on ? "Sound on" : "Sound off"}>
      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 9.5h3.2L12 5.5v13l-4.8-4H4z" />
        <path className="xp-nav-sound-wave" d="M15.5 9.2a4 4 0 0 1 0 5.6M18 6.8a7.5 7.5 0 0 1 0 10.4" />
        <path className="xp-nav-sound-mute" d="M16 9.5l5 5M21 9.5l-5 5" />
      </svg>
      <span className="sr-only">Sound</span>
    </button>
  )
}

function Monogram() {
  const [i, setI] = useState(0)
  const timer = useRef<number>()
  const start = () => {
    window.clearInterval(timer.current)
    timer.current = window.setInterval(() => setI((v) => (v + 1) % scripts.length), 1100)
  }
  const stop = () => { window.clearInterval(timer.current); setI(0) }
  useEffect(() => () => window.clearInterval(timer.current), [])
  // Five quick clicks and it explains itself.
  const clicks = useRef<number[]>([])
  const onClick = () => {
    const now = performance.now()
    clicks.current = [...clicks.current.filter((t) => now - t < 1600), now]
    if (clicks.current.length >= 5) { clicks.current = []; toast("R, ర, र: one letter in English, Telugu and Hindi, the three languages X-MuTeST covers.") }
  }
  return (
    <Link href="/" className="xp-nav-home" aria-label="Sai Rithwik Reddy Chirra, home" onClick={onClick} onMouseEnter={start} onMouseLeave={stop} onFocus={start} onBlur={stop}>
      <span key={i} aria-hidden="true">{scripts[i]}</span>
    </Link>
  )
}

// One dot, four skies. Click to change the palette; the site remembers it on this device.
function Swatch() {
  const [i, setI] = useState(0)
  useEffect(() => {
    let saved: string | null = null
    try { saved = localStorage.getItem("xp-palette") } catch {}
    const k = Math.max(0, PALETTES.findIndex((p) => p.id === saved))
    setI(k); document.documentElement.dataset.palette = PALETTES[k].id
  }, [])
  const next = () => {
    const k = (i + 1) % PALETTES.length
    setI(k); document.documentElement.dataset.palette = PALETTES[k].id
    try { localStorage.setItem("xp-palette", PALETTES[k].id) } catch {}
    toast(`Palette: ${PALETTES[k].name}`)
  }
  const after = PALETTES[(i + 1) % PALETTES.length].name
  return (
    <button type="button" className="xp-swatch" onClick={next} title={`Change colours (next: ${after})`} data-cursor={after}>
      <i aria-hidden="true" /><span className="sr-only">Change colours. Now {PALETTES[i].name}, next {after}.</span>
    </button>
  )
}

export function XpNav() {
  const pathname = usePathname()
  const [active, setActive] = useState<string | null>(null)
  const [raised, setRaised] = useState(false)
  const [closer, setCloser] = useState(false)

  useEffect(() => {
    const onCloser = (event: Event) => setCloser((event as CustomEvent<boolean>).detail)
    window.addEventListener("closer", onCloser)
    return () => window.removeEventListener("closer", onCloser)
  }, [])
  const { container, register, style } = useGlider<HTMLAnchorElement>(active)

  useEffect(() => {
    if (pathname !== "/") return setActive(pathname.startsWith("/projects") ? "projects" : null)
    const onScroll = () => setRaised(window.scrollY > 24)
    onScroll()
    window.addEventListener("scroll", onScroll, { passive: true })
    const visible = new Map<string, number>()
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => visible.set(entry.target.id, entry.isIntersecting ? entry.intersectionRatio : 0))
      const best = Array.from(visible.entries()).sort((a, b) => b[1] - a[1])[0]
      setActive(best && best[1] > 0 ? (best[0] === "research" ? "work" : best[0] === "toolkit" || best[0] === "education" ? "path" : best[0]) : null)
    }, { threshold: [0, 0.15, 0.4, 0.7], rootMargin: "-20% 0px -35% 0px" })
    watched.forEach((id) => { const node = document.getElementById(id); if (node) observer.observe(node) })
    return () => { observer.disconnect(); window.removeEventListener("scroll", onScroll) }
  }, [pathname])

  return (
    <nav className={`xp-nav ${raised ? "is-raised" : ""}`} aria-label="Main">
      <Monogram />
      <div className="xp-nav-links" ref={container as React.Ref<HTMLDivElement>}>
        <span className="xp-glider" style={style} aria-hidden="true" />
        {sections.map(([id, label]) => (
          <Link key={id} href={id === "projects" ? "/projects" : `/#${id}`} ref={register(id)} className={active === id ? "is-active" : undefined} aria-current={active === id ? "true" : undefined}>{label}</Link>
        ))}
      </div>
      <span className="xp-nav-rule" aria-hidden="true" />
      <CopyEmail className="xp-nav-copy" />
      <CommandButton />
      <Swatch />
      <SoundToggle />
      <button type="button" className={`xp-nav-eye ${closer ? "is-on" : ""}`} aria-pressed={closer} onClick={toggleCloser} title="Look closer (X)">
        <span className="xp-eye" aria-hidden="true" /><span className="sr-only">Look closer: show how each part was built</span>
      </button>
    </nav>
  )
}
