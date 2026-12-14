// The outline at the signal's end: an instrument's front panel (a screen with its graticule axes, soft keys, knobs and input connectors), as rounded
// rectangles in the outline's own unit box (x 0..1, y 0..KERET_ARANY). The scene (jelfutas.ts) draws each as dust along its edge. Pure data.

/** The outline's aspect (height / width). */
export const KERET_ARANY = 0.62

/** [x, y, w, h, radius, kind (0 outline, 1 mosaic of cells), gain] */
export type Alak = readonly [number, number, number, number, number, number, number]
const A = KERET_ARANY
const kor = (x: number, y: number, d: number, g: number): Alak => [x - d / 2, y - d / 2, d, d, d / 2, 0, g]
export const ALAKOK: readonly Alak[] = [
  [0, 0, 1, A, 0.04, 0, 1.0], // the case
  [0.04, 0.06, 0.6, 0.42, 0.018, 0, 1.15], // the screen
  [0.04, 0.268, 0.6, 0.004, 0, 0, 0.55], // graticule axes
  [0.338, 0.06, 0.004, 0.42, 0, 0, 0.55],
  ...[0, 1, 2, 3, 4].map((i): Alak => [0.05 + i * 0.12, 0.525, 0.1, 0.04, 0.01, 0, 1.0]), // soft keys
  kor(0.75, 0.11, 0.075, 1.2), kor(0.87, 0.11, 0.075, 1.2), // knobs
  kor(0.75, 0.24, 0.075, 1.2), kor(0.87, 0.24, 0.075, 1.2),
  kor(0.81, 0.37, 0.1, 1.3), // the big one
  kor(0.72, 0.53, 0.05, 1.4), kor(0.81, 0.53, 0.05, 1.4), kor(0.9, 0.53, 0.05, 1.4), // BNC inputs
]
