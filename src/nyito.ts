// The opening's picture: decides between the moving picture (WebGL2) and the still one (2D), and keeps either in step with the page's layout.
import { allokep } from './allokep.ts'
import { elrendezes, type Elrendezes } from './elrendezes.ts'
import { folyamKeszit, type Folyam } from './folyam-gl.ts'

declare global {
  interface Window {
    /** The CI hook: lets a software renderer move the picture; it changes what is admitted, never what is drawn. */
    __folyamProba?: boolean
  }
}

/**
 * A window of frames, and the mean frame time (ms) that counts as slow: well over 33, the steady 30 fps of a power-saving phone.
 * The first slow window halves the dust; after that two slow windows in a row stop it, so a few late frames do not.
 */
const ABLAK = 60
const LASSU_MS = 45

export interface Nyito {
  /** Re-reads whether the picture may move (reduced motion, the visitor's switch). */
  allit(): void
  /** The checks or the decision changed: the lines are laid out again. A place (page px from the opening's corner) sends a ring through the dust. */
  valtozas(hullam?: { x: number; y: number }): void
  /** False once this machine has turned out to keep the still picture. */
  kepes(): boolean
}

export function nyitoIndit(nyito: HTMLElement, mozoghat: () => boolean, valtozott: () => void): Nyito | null {
  const racs = nyito.querySelector<HTMLCanvasElement>('canvas.racs')
  const vaszon = nyito.querySelector<HTMLCanvasElement>('canvas.folyam')
  if (!racs || !vaszon) return null
  const proba = window.__folyamProba === true
  let gl: Folyam | null | undefined // undefined: not tried yet; null: this machine keeps the still picture
  let e: Elrendezes | null = null
  let latszik = true
  let keret = 0
  let ido = 0
  let utolso = 0
  let felezve = false
  let lassu = 0
  let idok: number[] = []
  const eger = { x: 0, y: 0, cel: 0, ero: 0 }

  const dpr = (): number => Math.min(window.devicePixelRatio || 1, 2)
  const allj = (): void => {
    cancelAnimationFrame(keret)
    keret = 0
  }

  function kocka(most: number): void {
    const dt = utolso ? Math.min(100, most - utolso) : 16
    utolso = most
    ido += dt / 1000
    eger.cel = Math.max(0, eger.cel - dt / 1200)
    eger.ero += (eger.cel - eger.ero) * Math.min(1, dt / 160)
    gl?.rajz(ido, [eger.x, eger.y, eger.ero])
    keret = requestAnimationFrame(kocka)
    if (proba) return
    idok.push(dt)
    if (idok.length < ABLAK) return
    const atlag = idok.slice(10).reduce((a, x) => a + x, 0) / (ABLAK - 10)
    idok = []
    if (atlag <= LASSU_MS) lassu = 0
    else if (!felezve) {
      felezve = true
      gl?.felez()
    } else if (++lassu === 2) marad()
  }

  /** From here on this machine keeps the still picture. */
  function marad(): void {
    gl = null
    allit()
    valtozott()
  }

  /** Starts, stops or redraws; `meret` when sizes or places changed. */
  function frissit(meret: boolean, dontes = false): void {
    const mozog = mozoghat() && gl !== null
    if (mozog && gl === undefined) {
      gl = folyamKeszit(vaszon!, proba)
      if (!gl) valtozott()
      return frissit(true)
    }
    const valt = nyito.classList.contains('mozog') !== mozog
    nyito.classList.toggle('mozog', mozog)
    if (meret) e = elrendezes(nyito)
    if (e && (meret || valt)) {
      allokep(racs!, e, dpr(), !mozog)
      if (mozog) gl?.meret(e, dpr(), dontes && !valt)
    }
    const fut = mozog && e !== null && latszik && !document.hidden
    // New sizes clear the canvas after this frame was drawn: draw it again, or the dust blinks while the window is resized.
    if (fut && meret) gl?.rajz(ido, [eger.x, eger.y, eger.ero])
    if (fut && !keret) {
      utolso = 0
      idok = []
      keret = requestAnimationFrame(kocka)
    } else if (!fut) allj()
  }
  const allit = (): void => frissit(false)

  vaszon.addEventListener('webglcontextlost', marad)
  new IntersectionObserver((b) => {
    latszik = b[b.length - 1].isIntersecting
    allit()
  }).observe(nyito)
  // The places are measured with the page's own font: drawing before it arrives would be drawing twice. Later calls come when the layout changes.
  new ResizeObserver(() => { if (e || document.fonts.status === 'loaded') frissit(true) }).observe(nyito)
  void document.fonts.ready.then(() => frissit(true))
  document.addEventListener('visibilitychange', allit)
  nyito.addEventListener('pointermove', (m) => {
    if (m.pointerType !== 'mouse') return
    const o = nyito.getBoundingClientRect()
    Object.assign(eger, { x: m.clientX - o.left, y: m.clientY - o.top, cel: 1 })
  })
  const valtozas = (h?: { x: number; y: number }): void => {
    if (h) gl?.hullam(h.x, h.y, ido)
    frissit(true, true)
  }
  return { allit, valtozas, kepes: () => gl !== null }
}
