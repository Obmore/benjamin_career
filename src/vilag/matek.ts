// Small math helpers of the world (no DOM, no GL).

export const korl = (x: number, a: number, b: number): number => Math.min(b, Math.max(a, x))

/** Smoothstep between a and b. */
export const sm = (a: number, b: number, x: number): number => {
  const t = korl((x - a) / (b - a), 0, 1)
  return t * t * (3 - 2 * t)
}

/** Where a picture goes on the canvas: every clip-space point (x, y) becomes (sx x + tx, sy y + ty). */
export interface Keretezes {
  sx: number
  sy: number
  tx: number
  ty: number
}

export type V3 = readonly [number, number, number]
