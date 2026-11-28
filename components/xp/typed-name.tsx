// "Rithwik", in the heading's own italic, one span per letter so the opening can write in "ithwik"
// after the R. The hero shows it still; the opening lands on these very letters.

export const NAME = "Rithwik"

type Props = { className?: string; letterRef?: (i: number, el: HTMLSpanElement | null) => void }

export function TypedName({ className, letterRef }: Props) {
  return (
    <span className={className} aria-hidden="true">
      {NAME.split("").map((c, i) => <span key={i} ref={letterRef ? (el) => letterRef(i, el) : undefined}>{c}</span>)}
    </span>
  )
}
