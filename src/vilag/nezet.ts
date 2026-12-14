// The look of the opening, as numbers (the post stack reads them). This is the earlier engine's "Mérőműszer" look, the one its opening used,
// reduced to the numbers the post stack uses; the switches (hatasok.ts) turn a number into 0 or scale it.
import type { HatasKapcsolo, HatasNev } from './hatasok.ts'

export interface Nezet {
  /** bloom and its fall as the picture forms, vignette, exposure, colour fringe, grain, light shafts, backdrop glow, the picture's light on the floor */
  bl: number
  blE: number
  vg: number
  xp: number
  szeg: number
  szem: number
  sh: number
  gl: number
  fe: number
}

export const MUSZER: Nezet = { bl: 0.5, blE: 0.85, vg: 0.75, xp: 1, szeg: 0.006, szem: 0.03, sh: 0, gl: 0.25, fe: 0 }

export function hatasos(n: Nezet, h: Readonly<Record<HatasNev, HatasKapcsolo>>): Nezet {
  const g = (nev: HatasNev): number => (h[nev].be ? Math.max(0, h[nev].ero) : 0)
  return { ...n, bl: n.bl * g('bloom'), szeg: n.szeg * g('szegely'), vg: n.vg * g('vignetta'), szem: n.szem * g('szemcse') }
}
