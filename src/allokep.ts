// The still parts of the opening, on a plain 2D canvas: the dotted ground, and, while nothing moves, the dust and the data dots too.
import { UT_PONT, type Elrendezes } from './elrendezes.ts'
import { adatPontok, porDb, porSzemek, SZEM, TAV } from './por.ts'

const korl = (x: number): number => Math.max(0, Math.min(1, x))
const sima = (a: number, b: number, x: number): number => {
  const t = korl((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}

/** What is on the canvas now, and the ground with the dust kept apart: a decision changes only the lines, and thirty thousand grains take long to draw again. */
let kesz = ''
let hatter: HTMLCanvasElement | undefined

export function allokep(vaszon: HTMLCanvasElement, e: Elrendezes, dpr: number, teljes: boolean): void {
  const kulcs = JSON.stringify([e.w, Math.round(e.h), dpr, Math.round(e.levelTeteje), e.jegyzet?.map(Math.round), teljes && [e.ut, e.tiltott]])
  const uj = kulcs !== kesz
  if (!uj && !teljes) return
  if (uj) hatter = teljes ? document.createElement('canvas') : undefined
  for (const v of uj && hatter ? [hatter, vaszon] : [vaszon]) Object.assign(v, { width: Math.round(e.w * dpr), height: Math.round(e.h * dpr) })
  const c = vaszon.getContext('2d')
  const ala = (hatter ?? vaszon).getContext('2d')
  if (!c || !ala) return
  c.fillStyle = ala.fillStyle = '#fff'
  if (uj) {
    ala.scale(dpr, dpr)
    alapkep(ala, e, dpr, teljes)
    kesz = kulcs
  }
  if (!hatter) return
  c.drawImage(hatter, 0, 0)
  c.scale(dpr, dpr)
  c.beginPath()
  const v = adatPontok(e)
  for (let i = 0; i < v.length; i += SZEM) {
    c.moveTo(v[i] + v[i + 4], v[i + 1])
    c.arc(v[i], v[i + 1], v[i + 4], 0, 6.2832)
  }
  c.fill()
}

function alapkep(c: CanvasRenderingContext2D, e: Elrendezes, dpr: number, teljes: boolean): void {
  const pont = (x: number, y: number, r: number, a: number): void => {
    if (a < 0.02 || x < -4 || x > e.w + 4 || y < -4 || y > e.h + 4) return
    c.globalAlpha = Math.min(1, a)
    // Under two pixels wide a square looks the same and is drawn twice as fast.
    if (r * dpr < 1) return c.fillRect(x - r * 0.886, y - r * 0.886, r * 1.772, r * 1.772)
    c.beginPath()
    c.arc(x, y, r, 0, 6.2832)
    c.fill()
  }

  // Order: an even grid seen in perspective. It ends where its rows would run together.
  const felul = e.levelTeteje - 60
  const mely = e.h - felul
  const racs = e.keskeny ? 0.05 : 0.036
  const szeles = (e.keskeny ? 840 : 1170) * racs
  for (let z = 1; ; z += racs) {
    const kozok = (mely * racs) / (z * z)
    const ero = korl((kozok - 1.4) / 4) * 0.42
    if (ero <= 0.02) break
    const dx = szeles / z
    const kozepX = e.w * 0.55
    const y = felul + mely / z
    const [bal, teto, jobb, alj] = e.jegyzet ?? [0, 0, 0, 0]
    const jegyzetnel = y > teto && y < alj
    for (let i = Math.ceil(-kozepX / dx); kozepX + i * dx <= e.w; i++) {
      const x = kozepX + i * dx
      if (!jegyzetnel || x < bal - 6 || x > jobb + 6) pont(x, y, (e.keskeny ? 1.1 : 1.35) / z ** 0.4, ero)
    }
  }
  if (!teljes) return

  // The dust at time 0: the same formula as the vertex shader in folyam-gl.ts, change both together.
  const p = porSzemek(porDb(e))
  const meret = e.keskeny ? 0.42 : 1
  for (let i = 0; i < p.length; i += SZEM) {
    const t = p[i] ** 0.92
    const k = Math.min(UT_PONT - 2, Math.floor(t * (UT_PONT - 1)))
    const u = t * (UT_PONT - 1) - k
    const w = meret * (8 + 74 * (1 - t) ** 1.15)
    const [co, si] = [Math.cos(t * 9), Math.sin(t * 9)]
    const x = e.ut[k][0] + (e.ut[k + 1][0] - e.ut[k][0]) * u + (p[i + 1] * co - p[i + 2] * si) * w * 1.25
    const y = e.ut[k][1] + (e.ut[k + 1][1] - e.ut[k][1]) * u + (p[i + 1] * si + p[i + 2] * co) * w * 0.62
    let a = p[i + 5] * sima(0, 0.02, t) * (1 - sima(0.985, 1, t)) * sima(0, 40, y)
    for (const [b, f, j, l] of e.tiltott) a *= sima(TAV[0], TAV[1], Math.hypot(Math.max(b - x, 0, x - j) / 2, Math.max(f - y, 0, y - l)))
    pont(x, y, p[i + 4], a)
  }
}
