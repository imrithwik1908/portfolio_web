// "Rithwik", set in Geist Mono, one span per letter so the opening can type it key by key. The
// hero shows it still; the opening types the very same spans and lands on them exactly.

export const NAME = "Rithwik"

type Props = { className?: string; letterRef?: (i: number, el: HTMLSpanElement | null) => void }

export function TypedName({ className, letterRef }: Props) {
  return (
    <span className={className} aria-hidden="true">
      {NAME.split("").map((c, i) => <span key={i} ref={letterRef ? (el) => letterRef(i, el) : undefined}>{c}</span>)}
    </span>
  )
}
