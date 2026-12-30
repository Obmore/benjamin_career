// Where the opening's picture runs, measured from the page itself: the dust flows from the empty corner into the letter, and dotted lines carry
// each request in the letter to its check, and from the checks where the system stopped on to the question it asks. Everything is in CSS px from the opening's top left corner. No drawing here.

export type Pont = readonly [number, number]
/** A box the dust must keep clear of: left, top, right, bottom. */
export type Doboz = readonly [number, number, number, number]

export interface Elrendezes {
  w: number
  h: number
  /** One column (phone, tablet): shorter path, thinner dust, the data lines run down the left side. */
  keskeny: boolean
  /** The dust's path, sampled at UT_PONT even steps. */
  ut: Pont[]
  /** The data lines, each as dots at even distances. */
  vonalak: Pont[][]
  tiltott: Doboz[]
  /** The note under the example: the dotted ground leaves it out, or its dots read as punctuation. */
  jegyzet: Doboz | null
  /** The top of the letter: the dotted ground starts a little above it. */
  levelTeteje: number
}

export const UT_PONT = 48
export const TILTOTT_MAX = 8

/** A Catmull-Rom curve through the points, at t 0..1. */
function gorbe(p: readonly Pont[], t: number): Pont {
  const n = p.length - 1
  const k = Math.min(n - 1, Math.floor(t * n))
  const u = t * n - k
  const at = (i: number): Pont => p[Math.max(0, Math.min(n, i))]
  const [a, b, c, d] = [at(k - 1), at(k), at(k + 1), at(k + 2)]
  const f = (i: 0 | 1): number =>
    0.5 * (2 * b[i] + (c[i] - a[i]) * u + (2 * a[i] - 5 * b[i] + 4 * c[i] - d[i]) * u * u + (3 * b[i] - a[i] - 3 * c[i] + d[i]) * u * u * u)
  return [f(0), f(1)]
}

/** A soft S from left to right. */
function iv(a: Pont, b: Pont): Pont[] {
  const h = (b[0] - a[0]) / 2
  return Array.from({ length: 33 }, (_, i) => {
    const t = i / 32
    const u = 1 - t
    return [
      u * u * u * a[0] + 3 * u * u * t * (a[0] + h) + 3 * u * t * t * (b[0] - h) + t * t * t * b[0],
      u * u * u * a[1] + 3 * u * u * t * a[1] + 3 * u * t * t * b[1] + t * t * t * b[1],
    ]
  })
}

/** Dots at even distances (about `lepes` px) along a polyline, both ends included. */
export function pontsor(p: readonly Pont[], lepes: number): Pont[] {
  const hossz = p.slice(1).map((q, i) => Math.hypot(q[0] - p[i][0], q[1] - p[i][1]))
  const teljes = hossz.reduce((a, b) => a + b, 0)
  const db = Math.max(1, Math.round(teljes / lepes))
  const ki: Pont[] = []
  let k = 0
  let elotte = 0
  for (let i = 0; i <= db; i++) {
    const s = (teljes * i) / db
    while (k < hossz.length - 1 && elotte + hossz[k] < s) elotte += hossz[k++]
    const t = hossz[k] ? Math.min(1, (s - elotte) / hossz[k]) : 0
    ki.push([p[k][0] + (p[k + 1][0] - p[k][0]) * t, p[k][1] + (p[k + 1][1] - p[k][1]) * t])
  }
  return ki
}

export function elrendezes(nyito: HTMLElement): Elrendezes | null {
  const o = nyito.getBoundingClientRect()
  const doboz = (e: Element): Doboz => {
    const r = e.getBoundingClientRect()
    return [r.left - o.left, r.top - o.top, r.right - o.left, r.bottom - o.top]
  }
  const egy = (s: string): Doboz | null => {
    const e = nyito.querySelector(s)
    return e && doboz(e)
  }
  const mind = (s: string): Doboz[] => [...nyito.querySelectorAll(s)].map(doboz)
  const level = egy('.level')
  const gombok = egy('.gombok')
  const dontes = egy('.dontes')
  const sorok = mind('.tetel')
  /** Where the system stopped: only these go on to the person. */
  const all = [...nyito.querySelectorAll('.tetel')].map((s) => s.classList.contains('all'))
  /** Which question belongs to the check. */
  const kerdese = [...nyito.querySelectorAll<HTMLElement>('.tetel')].map((s) => Number(s.dataset.kerdes ?? -1))
  /** Approved: every check runs on into the reply. */
  const kesz = nyito.classList.contains('kesz')
  const kerdesek = mind('.kerdes')
  const jelek = mind('.level mark')
  // After the approval one large sentence stands where the last two labels were.
  const feliratok = mind(kesz ? '.munka > div:first-child .lepes, .osszegzes' : '.lepes')
  if (!level || !gombok || !dontes || !sorok.length || jelek.length !== sorok.length || o.width < 1) return null

  const w = o.width
  const keskeny = sorok[0][1] >= level[3]
  const kozep = (d: Doboz): number => (d[1] + d[3]) / 2
  const alj = Math.max(gombok[3], egy('.tenyek')?.[3] ?? 0)
  const teto = level[1]
  const b = level[0]
  const j = keskeny ? level[2] : dontes[2]
  const pontok: Pont[] = keskeny
    ? [[w + 40, alj + 16], [w * 0.64, alj + 34], [w * 0.5, alj + 66], [level[2] - 52, teto - 40], [level[2] - 48, teto + 8]]
    : [[w + 110, alj * 0.4], [w + 6, alj * 0.62], [j - 170, alj * 0.72], [j - 330, alj * 0.88], [j - 560, alj + 14], [level[2] + 150, alj + 26], [b + (level[2] - b) * 0.82, teto + 8]]
  const ut = Array.from({ length: UT_PONT }, (_, i) => gorbe(pontok, i / (UT_PONT - 1)))

  // Each line starts and ends a little under the sheets, so the moving dots appear and vanish out of sight.
  const ALA = 10
  const vonalak: Pont[][] = []
  const kozepso = (sorok.length - 1) / 2
  if (keskeny) {
    const utolso = sorok[sorok.length - 1]
    const felirat = feliratok[feliratok.length - 1] ?? dontes
    sorok.forEach((s, i) => {
      const x = b + 8 + (sorok.length - 1 - i) * 11
      vonalak.push(pontsor([[x, level[3] - ALA], [x, kozep(s)], [s[0] + ALA, kozep(s)]], 7))
    })
    sorok.forEach((_, i) => {
      if (!all[i] && !kesz) return
      const x = (utolso[0] + utolso[2]) / 2 + (i - kozepso) * 11
      vonalak.push(pontsor([[x, sorok[kesz ? sorok.length - 1 : all.lastIndexOf(true)][3] - ALA], [x, felirat[1] - 8]], 7))
    })
  } else {
    let y = -Infinity
    sorok.forEach((s, i) => {
      y = Math.max(kozep(jelek[i]), y + 24)
      vonalak.push(pontsor(iv([level[2] - ALA, y], [s[0] + ALA, kozep(s)]), 8))
      const k = kesz ? s : kerdesek[kerdese[i]]
      // Between phone and desktop the decision stands under the checks: no line has to lead there.
      if ((all[i] || kesz) && k && dontes[0] > s[2]) vonalak.push(pontsor(iv([s[2] - ALA, kozep(s)], [dontes[0] + ALA, kozep(k)]), 8))
    })
  }

  const tiltott = [...mind('h1, .alcim, .gombok, .tenyek'), ...feliratok].slice(0, TILTOTT_MAX)
  return { w, h: o.height, keskeny, ut, vonalak, tiltott, jegyzet: egy('.forras'), levelTeteje: teto }
}
