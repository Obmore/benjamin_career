// The world's engine for this page: one WebGL2 canvas, one scene (the opening's Jelfutás) and the post stack, ported from the earlier site engine.
// The 2D trace (src/jel.ts) is the plain fallback: the world only takes over once its first frame is drawn, and gives the screen back on any trouble
// (no WebGL2 or a slow, software one; a lost context; a GPU that cannot keep up even on the light tier).
import { kontextus } from './gl.ts'
import { JEL_MINTAK } from './jel-alak.ts'
import { Jelfutas, JELFUTAS_VEGE, jelfutasKamera, szondaSzinpad } from './jelfutas.ts'
import { korl, type Keretezes } from './matek.ts'
import { hatasos, MUSZER } from './nezet.ts'
import { szinekOlvas } from './szinek.ts'
import { Utofeldolgozas, type Szint } from './utofeldolgozas.ts'

/** Why the world gave the screen back. */
export type BezarOk = 'kontextus' | 'letra' | 'hiba'

export interface Vilag {
  /** Re-reads whether the world may move (reduced motion, the visitor's switch) and whether it is on screen. */
  allit(): void
}

export interface VilagBeallitas {
  vaszon: HTMLCanvasElement
  /** The opening section (scroll and pointer) and its text (the picture stays in the band above it). */
  nyito: HTMLElement
  szoveg: HTMLElement
  mozoghat: () => boolean
  /** The first frame is on screen: the page may hide its 2D trace. */
  kesz: () => void
  /** The world closed itself: the page shows its 2D trace again. */
  bezart: (ok: BezarOk) => void
}

/** The CI hook: admit a software renderer (SwiftShader) so the world can be tested; it changes what is admitted, never what is drawn. */
interface Proba {
  szoftveres?: boolean
}
declare global {
  interface Window {
    __vilagProba?: Proba
  }
}

/** Particles: the full tier and the light one (a phone starts light); the brightness is calibrated for `ref` (the earlier engine did the same). */
const DB = { teljes: 150000, konnyu: 30000, ref: 60000 } as const
/** The quality ladder: a window of frames, the mean frame time over which the tier steps down, and over which (already light) the world closes. */
const ABLAK = 60
const LASSU_MS = 34
const ZARO_MS = 50
/** Of the stage's height, the part the picture uses (signal and instrument): the stage is framed so that this part fills the band above the text. */
const KEP_RESZ = 0.5
/** A software renderer (the earlier engine's gate, kapu.ts): the world would crawl there, so the page keeps its 2D trace. */
const SZOFTVERES = /swiftshader|llvmpipe|softpipe|basic render|microsoft basic|warp/i

function renderer(gl: WebGL2RenderingContext): string {
  const e = gl.getExtension('WEBGL_debug_renderer_info')
  return e ? String(gl.getParameter(e.UNMASKED_RENDERER_WEBGL)) : String(gl.getParameter(gl.RENDERER))
}

export async function vilagIndit(b: VilagBeallitas): Promise<Vilag | null> {
  const proba = window.__vilagProba?.szoftveres === true
  const gl = kontextus(b.vaszon, !proba)
  if (!gl) return null
  if (!proba && SZOFTVERES.test(renderer(gl))) {
    gl.getExtension('WEBGL_lose_context')?.loseContext()
    return null
  }
  const telefon = window.matchMedia('(pointer: coarse)').matches
  let szint: Szint = telefon ? 'konnyu' : 'teljes'
  const hdr = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))
  const maxPont = (gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE) as Float32Array)[1] || 64
  let post: Utofeldolgozas
  let jf: Jelfutas
  try {
    ;[post, jf] = await Promise.all([Utofeldolgozas.keszit(gl, hdr, () => {}, () => {}), Jelfutas.keszit(gl, JEL_MINTAK)])
  } catch {
    return null
  }
  const szinek = szinekOlvas(document.documentElement)

  let elo = true
  let fut = false
  let latszik = true
  let keret = 0
  let kocka = 0
  let t = 0
  let utolso = 0
  let giris = 0
  let elsoKesz = false
  const idok: number[] = []
  // the probe: the pointer lights the dust near it while it moves (a response, never idle motion)
  const szonda = { x: 0, y: 0, er: 0, feny: 0 }

  function bezar(ok: BezarOk): void {
    if (!elo) return
    elo = false
    fut = false
    cancelAnimationFrame(keret)
    post.megsemmisit()
    jf.dispose()
    b.bezart(ok)
  }

  b.vaszon.addEventListener('webglcontextlost', (e) => {
    e.preventDefault()
    bezar('kontextus')
  })

  /** The framing: the stage's top at the canvas top, scaled so that its picture part fills the band above the text. */
  function keretezes(H: number, dpr: number): { kr: Keretezes; asp: number } {
    const fent = b.szoveg.getBoundingClientRect().top - b.vaszon.getBoundingClientRect().top
    const sav = Math.max(H * 0.25, Math.min(H, (fent - 28) * dpr)) // a margin: the raw dust spreads a little past the stage band
    const sy = Math.min(1, sav / KEP_RESZ / H)
    const W = b.vaszon.width
    return { kr: { sx: 1, sy, tx: 0, ty: 1 - sy }, asp: W / (H * sy) }
  }

  function rajz(mozog: boolean): void {
    const dpr = Math.min(window.devicePixelRatio || 1, szint === 'teljes' ? 1.5 : 1)
    const W = Math.max(2, Math.round(b.vaszon.clientWidth * dpr))
    const H = Math.max(2, Math.round(b.vaszon.clientHeight * dpr))
    if (b.vaszon.width !== W || b.vaszon.height !== H) {
      b.vaszon.width = W
      b.vaszon.height = H
    }
    post.meret(W, H)
    const { kr, asp } = keretezes(H, dpr)
    const n = b.nyito.getBoundingClientRect()
    const p = korl(-n.top / Math.max(1, n.height), 0, 1) * JELFUTAS_VEGE
    const kam = jelfutasKamera(p)
    const sc = post.scene
    gl!.bindFramebuffer(gl!.FRAMEBUFFER, sc.fbo)
    gl!.viewport(0, 0, sc.w, sc.h)
    gl!.clearColor(szinek.hatter[0], szinek.hatter[1], szinek.hatter[2], 1)
    gl!.clear(gl!.COLOR_BUFFER_BIT)
    const db = szint === 'teljes' ? DB.teljes : DB.konnyu
    const sz = szondaSzinpad((szonda.x - kr.tx) / kr.sx, (szonda.y - kr.ty) / kr.sy, asp)
    if (kam.suly * giris > 0.003) {
      jf.rajz({ gl: gl!, w: W, h: H, keret: kr, asp, t: mozog ? t : 0, kamera: kam, gain: kam.suly * giris, szonda: { x: sz.x, y: sz.y, er: mozog ? szonda.feny : 0 }, szinek, db, dbRef: DB.ref, maxPont, giris: 1 })
    }
    post.rajzol(szint, szinek, { nezet: hatasos(MUSZER, post.hatasok), forma: 0, mozdulatlan: !mozog, kocka, feny: null, kep: null, tiszta: null, giris })
    kocka++
    if (!elsoKesz) {
      elsoKesz = true
      b.kesz()
    }
  }

  /** The quality ladder: a slow window steps the tier down; a slow window on the light tier closes the world. A software renderer under test is never judged. */
  function letra(dt: number): void {
    if (proba) return
    idok.push(dt)
    if (idok.length < ABLAK) return
    const atlag = idok.slice(10).reduce((a, x) => a + x, 0) / (idok.length - 10)
    idok.length = 0
    if (szint === 'teljes' && atlag > LASSU_MS) szint = 'konnyu'
    else if (szint === 'konnyu' && atlag > ZARO_MS) bezar('letra')
  }

  function ciklus(most: number): void {
    if (!fut || !elo) return
    const dt = utolso ? Math.min(100, most - utolso) : 16
    utolso = most
    t += dt / 1000
    giris = Math.min(1, giris + dt / 1200)
    szonda.er = Math.max(0, szonda.er - dt / 900)
    szonda.feny += (szonda.er * 0.7 - szonda.feny) * Math.min(1, (dt / 1000) * 6)
    try {
      rajz(true)
    } catch {
      bezar('hiba')
      return
    }
    letra(dt)
    keret = requestAnimationFrame(ciklus)
  }

  function allit(): void {
    if (!elo) return
    const mozog = b.mozoghat()
    const kell = mozog && latszik && !document.hidden
    if (kell && !fut) {
      fut = true
      utolso = 0
      idok.length = 0
      keret = requestAnimationFrame(ciklus)
    } else if (!kell) {
      if (fut) {
        fut = false
        cancelAnimationFrame(keret)
      }
      // a still world: the full picture at time 0, drawn once
      giris = 1
      try {
        rajz(false)
      } catch {
        bezar('hiba')
      }
    }
  }

  new IntersectionObserver((e) => {
    latszik = e.some((x) => x.isIntersecting)
    allit()
  }).observe(b.vaszon)
  document.addEventListener('visibilitychange', allit)
  window.addEventListener('resize', () => {
    if (!fut && elo) allit()
  })
  // scrolling zooms the stage toward the instrument: a still world redraws on scroll, a moving one picks it up in its loop
  window.addEventListener('scroll', () => {
    if (!fut && elo && latszik) allit()
  }, { passive: true })
  b.nyito.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return
    const r = b.vaszon.getBoundingClientRect()
    szonda.x = ((e.clientX - r.left) / r.width) * 2 - 1
    szonda.y = 1 - ((e.clientY - r.top) / r.height) * 2
    szonda.er = 1
  })

  allit()
  return { allit }
}
