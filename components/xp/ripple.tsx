"use client"

import { useEffect } from "react"
import { drop, tick, unlock } from "@/components/xp/sound"

// A click on empty space leaves a small trace: a faint ring widening out, and a few specks of
// starlight drifting off and going out. Nothing on links, buttons, text, images or anything else
// that does or says something; never with reduced motion. Each click also makes its small sound
// (see sound.ts): a tick on things that act, a soft drop on empty space.
//
// Clicks on empty space also turn up small hidden details, one per click, in order, where the
// click landed: true things from the résumé and the projects (lib/resume.json,
// lib/portfolio-data.ts), and a few about the site itself. Where you are in the list is kept for
// the visit.
const DETAILS = [
  "Three native speakers marked 16,830 posts, word by word, for the AAAI paper.",
  "Those posts are in English, Hindi and Telugu.",
  "Before Arizona: four years of computer science at IIIT Dharwad.",
  "My first internship, in the summer of 2023, was building web pages at CodeAlpha.",
  "AgentGuard grades every run with 13 evaluators: 9 rules and 4 LLM judges.",
  "The little sun by \"Tempe, Arizona\" turns into a moon when it's night there.",
  "Every sound here is made in your browser. There are no audio files.",
  "On a keyboard, ⌘K gets you anywhere on this site.",
]
const SEEN = "xp-secret"

function reveal(x: number, y: number) {
  let n = 0
  try { n = Number(sessionStorage.getItem(SEEN)) || 0 } catch { /* storage blocked: start over each time */ }
  const last = n >= DETAILS.length
  const text = last ? "That's all of them. Thanks for poking around." : DETAILS[n]
  try { sessionStorage.setItem(SEEN, String(last ? 0 : n + 1)) } catch { /* fine */ }
  document.querySelector(".xp-secret")?.remove()
  const el = document.createElement("p")
  el.className = "xp-secret"
  el.setAttribute("role", "status")
  el.innerHTML = `<span></span><small></small>`
  el.firstChild!.textContent = text
  el.lastChild!.textContent = last ? "" : `${n + 1} of ${DETAILS.length}`
  document.body.appendChild(el)
  const w = el.offsetWidth, h = el.offsetHeight
  el.style.left = `${Math.max(12, Math.min(window.innerWidth - w - 12, x + 14))}px`
  el.style.top = `${Math.max(12, Math.min(window.innerHeight - h - 12, y - h - 10))}px`
  window.setTimeout(() => el.classList.add("is-out"), 3600)
  window.setTimeout(() => el.remove(), 4400)
}
const ACTS = "a, button, [role=button], summary, select, label, input[type=checkbox], input[type=radio]"
const BUSY = "a, button, input, textarea, select, label, summary, [role=button], [tabindex], p, h1, h2, h3, h4, li, dt, dd, blockquote, figure, img, svg, canvas:not(.xp-stars), pre, code, .pc, .xp-cmd, .xp-write, [data-no-ripple]"

export function Ripple() {
  useEffect(() => {
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    const onDown = (e: PointerEvent) => {
      unlock()
      if (e.button !== 0 || !(e.target instanceof Element)) return
      if (e.target.closest(ACTS)) { tick(); return }
      if (e.target.closest(BUSY) || window.getSelection()?.toString()) return
      drop()
      if (!document.documentElement.classList.contains("is-writing")) reveal(e.clientX, e.clientY)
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
