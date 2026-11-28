"use client"

import { useEffect } from "react"
import { drop, tick, unlock } from "@/components/xp/sound"

// A click on empty space leaves a small trace: a faint ring widening out, and a few specks of
// starlight drifting off and going out. Nothing on links, buttons, text, images or anything else
// that does or says something; never with reduced motion. Each click also makes its small sound
// (see sound.ts): a tick on things that act, a soft drop on empty space.
//
// Clicks on empty space also plant a star (ambient.tsx joins quick ones into a constellation) and,
// on a lone click, leave a few faint words where the click landed: small true things from the
// résumé and the projects (lib/resume.json, lib/portfolio-data.ts) and about the site itself, one
// per click, in order, gone in a couple of seconds. Where you are in the list is kept for the visit.
const DETAILS = [
  "try clicking quickly",
  "16,830 posts, marked word by word",
  "English · Hindi · Telugu",
  "MuRIL for Telugu, XLM-R for Hindi",
  "IIIT Dharwad, 2021 – 2025",
  "first internship: CodeAlpha, 2023",
  "20% faster inference at IIT Indore",
  "40,000+ records at Blackcoffer",
  "13 evaluators in AgentGuard",
  "face, voice and words, together",
  "Tempe: a sun by day, a moon by night",
  "every sound here is synthesized",
  "⌘K goes anywhere",
]
const SEEN = "xp-secret"
const JOIN = 1800 // a click this soon after the last, and near it, is drawing a constellation

function reveal(x: number, y: number) {
  let n = 0
  try { n = Number(sessionStorage.getItem(SEEN)) || 0 } catch { /* storage blocked: start over each time */ }
  try { sessionStorage.setItem(SEEN, String((n + 1) % DETAILS.length)) } catch { /* fine */ }
  document.querySelector(".xp-secret")?.remove()
  const el = document.createElement("span")
  el.className = "xp-secret"
  el.setAttribute("aria-hidden", "true")
  el.textContent = DETAILS[n % DETAILS.length]
  document.body.appendChild(el)
  const w = el.offsetWidth
  el.style.left = `${Math.max(10, Math.min(window.innerWidth - w - 10, x - w / 2))}px`
  el.style.top = `${Math.max(10, y - 34)}px`
  window.setTimeout(() => el.remove(), 2400)
}

const ACTS = "a, button, [role=button], summary, select, label, input[type=checkbox], input[type=radio]"
const BUSY = "a, button, input, textarea, select, label, summary, [role=button], [tabindex], p, h1, h2, h3, h4, li, dt, dd, blockquote, figure, img, svg, canvas:not(.xp-stars), pre, code, .pc, .xp-cmd, .xp-write, [data-no-ripple]"

export function Ripple() {
  useEffect(() => {
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    let lastAt = -1e9, lastX = 0, lastY = 0
    const onDown = (e: PointerEvent) => {
      unlock()
      if (e.button !== 0 || !(e.target instanceof Element)) return
      if (e.target.closest(ACTS)) { tick(); return }
      if (e.target.closest(BUSY) || window.getSelection()?.toString()) return
      drop()
      if (!document.documentElement.classList.contains("is-writing")) {
        // a click soon after the last one, and near it, is drawing a constellation: no card then
        const now = performance.now()
        const drawing = now - lastAt < JOIN && Math.hypot(e.clientX - lastX, e.clientY - lastY) < Math.max(360, window.innerWidth * 0.3)
        lastAt = now; lastX = e.clientX; lastY = e.clientY
        if (drawing) document.querySelector(".xp-secret")?.classList.add("is-out")
        else reveal(e.clientX, e.clientY)
        window.dispatchEvent(new CustomEvent("xp-plant", { detail: { x: e.clientX, y: e.clientY } }))
      }
      if (still) return
      const at = document.createElement("span")
      at.className = "xp-ripple"
      at.style.left = `${e.clientX}px`
      at.style.top = `${e.clientY}px`
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + Math.random() * 0.9
        const d = 16 + Math.random() * 20
        const s = document.createElement("i")
        s.style.setProperty("--dx", `${Math.cos(a) * d}px`)
        s.style.setProperty("--dy", `${Math.sin(a) * d}px`)
        s.style.setProperty("--delay", `${Math.round(Math.random() * 80)}ms`)
        at.appendChild(s)
      }
      document.body.appendChild(at)
      window.setTimeout(() => at.remove(), 1100)
    }
    window.addEventListener("pointerdown", onDown, true)
    window.addEventListener("keydown", unlock, true)
    return () => { window.removeEventListener("pointerdown", onDown, true); window.removeEventListener("keydown", unlock, true) }
  }, [])
  return null
}
