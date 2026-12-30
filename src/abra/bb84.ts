// Textbook BB84: random bits in random bases; where the two bases agree the bit is kept. Noise makes a photon forget its state,
// and somebody who measures and resends does the same in half of the bases. No loss, no detector effects, no finite-key correction.

export interface Foton { egyezik: boolean; zaj: number; dob: number; kemBazis: boolean; kemDob: number }

/** The same photons on every visit, so moving the slider only turns the ones it should. */
export function fotonok(db: number): Foton[] {
  let a = 0x2f6e2b1
  const r = (): number => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  return Array.from({ length: db }, () => ({ egyezik: r() < 0.5, zaj: r(), dob: r(), kemBazis: r() < 0.5, kemDob: r() }))
}
/** Whether the kept bit is wrong: a photon that lost its state gives a coin toss. */
export function hibas(f: Foton, zaj: number, kem: boolean): boolean {
  if (kem && !f.kemBazis && f.kemDob < 0.5) return !(f.zaj < zaj && f.dob < 0.5)
  return f.zaj < zaj && f.dob < 0.5
}
const h = (p: number): number => (p <= 0 || p >= 1 ? 0 : -p * Math.log2(p) - (1 - p) * Math.log2(1 - p))
/** The secret part of the kept bits (Shor and Preskill): 1 - 2h(Q), nothing above about 11%. */
export const titkosResz = (q: number): number => (q >= 0.5 ? 0 : Math.max(0, 1 - 2 * h(q)))
