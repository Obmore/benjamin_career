// The dust and the dots as numbers, shared by the moving picture (folyam-gl.ts) and the still one (allokep.ts), so the two always look the same.
import type { Elrendezes } from './elrendezes.ts'

/** How much of the path a grain covers in a second. */
export const POR_SEBESSEG = 0.018
/** Dot distances a data dot covers in a second. */
export const ADAT_SEBESSEG = 3.2
/** The dust keeps this far (px) from the texts: nothing up to the first distance, everything from the second; sideways it counts half, a softer edge. */
export const TAV: readonly [number, number] = [6, 46]
/** Floats for each point: four for where it is, two for its radius (px) and its strength. */
export const SZEM = 6

/** A fixed sequence of 0..1 numbers: the same picture on every visit. */
function sorozat(mag: number): () => number {
  let x = mag
  return () => (x = (x * 16807) % 2147483647) / 2147483647
}

/** Grains: where on the path it starts, its offset from the path (two normal numbers), one spare; radius, strength. */
export function porSzemek(db: number): Float32Array {
  const r = sorozat(7)
  const g = (): number => Math.sqrt(-2 * Math.log(r() + 1e-9)) * Math.cos(6.2832 * r())
  const ki = new Float32Array(db * SZEM)
  for (let i = 0; i < db; i++) ki.set([r(), g(), g(), 0, r() < 0.03 ? 2.2 : 0.5 + r() * 0.9, 0.24 + 0.72 * r()], i * SZEM)
  return ki
}

/** Data dots: each one's place and the next one's (it moves from one to the other, then the pattern repeats); radius, strength. */
export function adatPontok(e: Elrendezes): Float32Array {
  const sugar = e.keskeny ? 2.1 : 2.5
  return Float32Array.from(e.vonalak.flatMap((v) => v.slice(1).flatMap((b, i) => [v[i][0], v[i][1], b[0], b[1], sugar, 1])))
}

export const porDb = (e: Elrendezes): number => (e.keskeny ? 6500 : 30000)
