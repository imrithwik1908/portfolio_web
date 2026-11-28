// "Rithwik", written with a pen: the single-line strokes of EMS Readability Italic (Sheldon B.
// Michaels, a single-stroke version of Source Sans Pro Light Italic; SIL Open Font License), set on
// a box where 1em = 200 units and the baseline is y = 0. The font's points are kept, but the
// strokes are reordered and turned round so they go the way a person writes: the R's stem down,
// then its bowl, then its leg; stems top to bottom; i dots and the t cross after their letters.
// Corners stay sharp; curves are smoothed through the font's points. The hero shows it still; the
// opening writes it stroke by stroke and lands on exactly these lines. The font licence is in
// licenses/EMS-OFL.txt.

export type Mark = { d: string } | { dot: [number, number] }

export const MARKS: Mark[] = [
  { d: "M 54.8 -136.3 L 31.1 -4.0" }, // R: stem
  { d: "M 54.8 -136.3 C 54.8 -136.3 89.4 -136.9 98.5 -136.3 C 107.6 -135.7 105.7 -134.5 109.2 -132.9 C 112.7 -131.4 117.0 -130.2 119.7 -127.1 C 122.4 -123.9 124.9 -117.9 125.6 -113.8 C 126.2 -109.7 124.7 -106.5 123.7 -102.5 C 122.7 -98.5 122.0 -93.8 119.7 -89.9 C 117.4 -85.9 113.4 -81.6 109.8 -78.8 C 106.3 -75.9 103.0 -74.3 98.5 -72.7 C 94.0 -71.0 91.9 -69.5 82.7 -68.9 C 73.6 -68.3 43.7 -68.9 43.7 -68.9" }, // R: bowl
  { d: "M 80.6 -68.9 L 107.7 -4.0" }, // R: leg
  { d: "M 167.4 -100.6 L 150.2 -3.3" }, // i
  { dot: [169, -141] }, // i: dot
  { d: "M 226.2 -128.3 C 226.2 -128.3 223.7 -114.8 220.7 -98.5 C 217.7 -82.2 210.6 -44.2 208.3 -30.5 C 206.0 -16.7 206.2 -19.7 206.9 -15.9 C 207.5 -12.0 209.8 -9.1 212.1 -7.3 C 214.4 -5.4 217.7 -5.1 220.7 -4.6 C 223.7 -4.2 227.3 -4.1 230.2 -4.6 C 233.0 -5.2 237.9 -7.9 237.9 -7.9" }, // t
  { d: "M 201.0 -98.5 L 251.8 -98.5" }, // t: cross
  { d: "M 295.5 -150.2 L 269.0 -4.6 C 269.0 -4.6 278.2 -62.9 282.2 -76.7 C 286.3 -90.4 289.8 -84.2 293.4 -87.4 C 296.9 -90.5 299.5 -93.1 303.5 -95.3 C 307.4 -97.5 312.9 -99.5 317.3 -100.6 C 321.7 -101.7 325.6 -103.0 329.9 -101.9 C 334.2 -100.7 340.3 -96.7 343.1 -93.9 C 346.0 -91.0 346.6 -88.7 347.1 -84.6 C 347.7 -80.6 348.3 -83.0 346.3 -69.5 C 344.3 -56.1 335.2 -4.0 335.2 -4.0" }, // h
  { d: "M 387.2 -101.2 L 397.7 -2.0 L 400.5 -2.0 L 446.0 -101.2 L 450.0 -101.2 L 460.5 -2.0 L 463.3 -2.0 L 508.8 -101.2" }, // w
  { d: "M 545.8 -100.6 L 528.6 -3.3" }, // i
  { dot: [547, -141] }, // i: dot
  { d: "M 605.2 -150.8 L 578.8 -3.3" }, // k
  { d: "M 654.2 -100.6 L 584.6 -31.1" }, // k: arm
  { d: "M 617.0 -64.3 L 644.3 -3.3" }, // k: leg
]

export const VB = { x: 23, y: -159, w: 639, h: 165 }
export const DOT_R = 8
// how many of the marks above make the R, which is written slowly
export const R_MARKS = 3

type Props = { className?: string; pathRef?: (i: number, el: SVGPathElement | SVGCircleElement | null) => void }

export function Signature({ className, pathRef }: Props) {
  return (
    <svg className={className} viewBox={`${VB.x} ${VB.y} ${VB.w} ${VB.h}`} overflow="visible" aria-hidden="true" focusable="false">
      {MARKS.map((m, i) =>
        "d" in m
          ? <path key={i} ref={pathRef ? (el) => pathRef(i, el) : undefined} d={m.d} pathLength={1} />
          : <circle key={i} ref={pathRef ? (el) => pathRef(i, el) : undefined} cx={m.dot[0]} cy={m.dot[1]} r={DOT_R} />,
      )}
    </svg>
  )
}
