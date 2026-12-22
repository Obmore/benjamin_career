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

/** A window of frames, and the mean frame time (ms) over which the dust is halved, then, on the second slow window, stopped. */
const ABLAK = 60
const LASSU_MS = 34

export interface Nyito {
  /** Re-reads whether the picture may move (reduced motion, the visitor's switch). */
  allit(): void
}

export function nyitoIndit(nyito: HTMLElement, mozoghat: () => boolean): Nyito | null {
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
    if (atlag <= LASSU_MS) return
    if (++lassu === 1) gl?.felez()
    else {
      gl = null
      allit()
    }
  }

  /** Starts, stops or redraws; `meret` when sizes or places changed. */
  function frissit(meret: boolean): void {
    const mozog = mozoghat() && gl !== null
    if (mozog && gl === undefined) {
      gl = folyamKeszit(vaszon!, proba)
      return frissit(true)
    }
    const valt = nyito.classList.contains('mozog') !== mozog
    nyito.classList.toggle('mozog', mozog)
    if (meret) e = elrendezes(nyito)
    if (e && (meret || valt)) {
      allokep(racs!, e, dpr(), !mozog)
      if (mozog) gl?.meret(e, dpr())
    }
    const fut = mozog && e !== null && latszik && !document.hidden
    if (fut && !keret) {
      utolso = 0
      idok = []
      keret = requestAnimationFrame(kocka)
    } else if (!fut) allj()
  }
  const allit = (): void => frissit(false)

  vaszon.addEventListener('webglcontextlost', () => {
    gl = null
    allit()
  })
  new IntersectionObserver((b) => {
    latszik = b[b.length - 1].isIntersecting
    allit()
  }).observe(nyito)
  // The first call comes at once; later ones when the layout or the web font changes the opening's boxes.
  new ResizeObserver(() => frissit(true)).observe(nyito)
  void document.fonts.ready.then(() => frissit(true))
  document.addEventListener('visibilitychange', allit)
  nyito.addEventListener('pointermove', (m) => {
    if (m.pointerType !== 'mouse') return
    const o = nyito.getBoundingClientRect()
    Object.assign(eger, { x: m.clientX - o.left, y: m.clientY - o.top, cel: 1 })
  })
  return { allit }
}
