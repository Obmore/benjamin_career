// The scope trace of the opening: CH1 (gold) is a measured burst with noise, CH2 (cyan) a digital line.
// Plain 2D canvas, no glow blur: a wide faint stroke under a thin bright one reads as phosphor.
// Reduced motion or the visitor's "Mozgás: ki" draws one still frame.

export interface Jel {
  indit(): void
  allit(): void
  rajzolEgyszer(): void
}

const ARANY = '232, 180, 81'
const CIAN = '111, 211, 214'

/** A deterministic pseudo-random sequence, so the still frame looks the same on every visit. */
function zajTabla(n: number, mag: number): Float32Array {
  const t = new Float32Array(n)
  let x = mag
  for (let i = 0; i < n; i++) {
    x = (x * 1664525 + 1013904223) % 4294967296
    t[i] = x / 4294967296 - 0.5
  }
  return t
}

const ZAJ = zajTabla(2048, 7)

/** CH1 at phase u (0..1 across the screen) and time t (s): a ringing burst that drifts, plus noise. */
function ch1(u: number, t: number): number {
  const kozep = 0.42 + 0.06 * Math.sin(t * 0.35)
  const d = u - kozep
  const burkolo = Math.exp(-((d * 5.2) ** 2))
  const rezges = Math.sin((u * 46 - t * 3.1) * Math.PI) * burkolo
  const alap = 0.12 * Math.sin((u * 3 + t * 0.2) * Math.PI)
  const zaj = ZAJ[Math.floor((u * 2047 + t * 380) % 2047)] * (0.08 + 0.22 * burkolo)
  return rezges * 0.72 + alap + zaj
}

/** CH2: a slow digital line (a clock with a data edge), the software channel. */
function ch2(u: number, t: number): number {
  const fazis = (u * 9 - t * 0.6) % 1
  const ora = (fazis + 1) % 1 < 0.5 ? 1 : 0
  return ora
}

/**
 * `szoveg` is the opening text: the traces stay in the band above it, so no line ever crosses the headline.
 */
export function jelLetrehoz(canvas: HTMLCanvasElement, szoveg: HTMLElement | null, mozoghat: () => boolean): Jel {
  const ctx = canvas.getContext('2d')
  let fut = false
  let latszik = true
  let kezdet = performance.now()
  let keret = 0

  function meret(): { w: number; h: number } {
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const w = Math.max(1, Math.round(canvas.clientWidth * dpr))
    const h = Math.max(1, Math.round(canvas.clientHeight * dpr))
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w
      canvas.height = h
    }
    return { w, h }
  }

  function vonal(w: number, f: (u: number) => number, kozepY: number, ampl: number, szin: string, vastag: number): void {
    if (!ctx) return
    const lepes = Math.max(2, Math.round(w / 720))
    ctx.beginPath()
    for (let x = 0; x <= w; x += lepes) {
      const y = kozepY - f(x / w) * ampl
      if (x === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.lineJoin = 'round'
    ctx.strokeStyle = `rgba(${szin}, 0.16)`
    ctx.lineWidth = vastag * 5
    ctx.stroke()
    ctx.strokeStyle = `rgba(${szin}, 0.95)`
    ctx.lineWidth = vastag
    ctx.stroke()
  }

  /** The usable height in canvas pixels: from the top down to just above the opening text. */
  function sav(h: number, dpr: number): number {
    if (!szoveg) return h
    const fent = szoveg.getBoundingClientRect().top - canvas.getBoundingClientRect().top
    return Math.max(h * 0.25, Math.min(h, (fent - 20) * dpr))
  }

  function rajz(t: number): void {
    if (!ctx) return
    const { w, h } = meret()
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const b = sav(h, dpr)
    ctx.clearRect(0, 0, w, h)
    vonal(w, (u) => ch1(u, t), b * 0.5, b * 0.3, ARANY, 1.6 * dpr)
    vonal(w, (u) => ch2(u, t), b * 0.93, b * 0.045, CIAN, 1.1 * dpr)
  }

  function ciklus(most: number): void {
    if (!fut) return
    rajz((most - kezdet) / 1000)
    keret = requestAnimationFrame(ciklus)
  }

  function allit(): void {
    const kell = latszik && !document.hidden && mozoghat()
    if (kell && !fut) {
      fut = true
      kezdet = performance.now() - 4000
      keret = requestAnimationFrame(ciklus)
    } else if (!kell && fut) {
      fut = false
      cancelAnimationFrame(keret)
      rajz(4)
    } else if (!kell) {
      rajz(4)
    }
  }

  if ('IntersectionObserver' in window) {
    new IntersectionObserver((e) => {
      latszik = e.some((x) => x.isIntersecting)
      allit()
    }).observe(canvas)
  }
  document.addEventListener('visibilitychange', allit)
  window.addEventListener('resize', () => { if (!fut) rajz(4) })

  return { indit: allit, allit, rajzolEgyszer: () => rajz(4) }
}
