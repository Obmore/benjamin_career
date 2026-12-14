import { jelLetrehoz } from './jel.ts'

const MOZGAS_KULCS = 'mozgas'
const csokkentett = window.matchMedia('(prefers-reduced-motion: reduce)')

function mozgasKi(): boolean {
  try {
    return localStorage.getItem(MOZGAS_KULCS) === 'ki'
  } catch {
    return false
  }
}

const mozoghat = (): boolean => !csokkentett.matches && !mozgasKi()

const canvas = document.querySelector<HTMLCanvasElement>('canvas.jel')
const szoveg = document.querySelector<HTMLElement>('.nyito-szoveg')
// While the 3D world is on screen the 2D trace (the plain fallback) rests.
let vilagBe = false
const jel = canvas ? jelLetrehoz(canvas, szoveg, () => mozoghat() && !vilagBe) : null
jel?.indit()
let vilag: { allit(): void } | null = null
const mindent = (): void => {
  jel?.allit()
  vilag?.allit()
}
csokkentett.addEventListener('change', () => { mindent(); mozgasGomb() })

// The 3D world (src/vilag) is loaded after the page, and only where it can do well: WebGL2, no data saver, no slow connection.
// If its first frame is not on screen within 20 s, the 2D trace simply stays.
interface Halozat { saveData?: boolean; effectiveType?: string }
function vilagJohet(): boolean {
  const h = (navigator as Navigator & { connection?: Halozat }).connection
  if (h?.saveData || h?.effectiveType === '2g' || h?.effectiveType === 'slow-2g') return false
  return 'WebGL2RenderingContext' in window
}
const vaszon = document.querySelector<HTMLCanvasElement>('canvas.vilag')
const nyito = document.getElementById('nyito')
function vilagBetolt(): void {
  if (!vaszon || !nyito || !szoveg || !vilagJohet()) return
  let lejart = false
  const ora = window.setTimeout(() => { lejart = true }, 20000)
  import('./vilag/motor.ts')
    .then(({ vilagIndit }) =>
      vilagIndit({
        vaszon,
        nyito,
        szoveg,
        mozoghat,
        kesz: () => {
          if (lejart) return
          window.clearTimeout(ora)
          vilagBe = true
          document.documentElement.classList.add('vilag-be')
          jel?.allit()
        },
        bezart: () => {
          vilagBe = false
          vilag = null
          document.documentElement.classList.remove('vilag-be')
          jel?.allit()
        },
      }),
    )
    .then((v) => {
      if (v && !lejart) vilag = v
    })
    .catch(() => { /* the 2D trace stays */ })
}
if (document.readyState === 'complete') vilagBetolt()
else window.addEventListener('load', vilagBetolt, { once: true })

// "Mozgás" switch: the visitor's own choice, kept on this device only.
const gomb = document.querySelector<HTMLButtonElement>('button.mozgas')
function mozgasGomb(): void {
  if (!gomb) return
  const be = mozoghat()
  gomb.textContent = be ? 'Mozgás: be' : 'Mozgás: ki'
  gomb.setAttribute('aria-pressed', String(be))
  gomb.disabled = csokkentett.matches
}
gomb?.addEventListener('click', () => {
  try {
    if (mozgasKi()) localStorage.removeItem(MOZGAS_KULCS)
    else localStorage.setItem(MOZGAS_KULCS, 'ki')
  } catch {
    /* storage blocked: the switch then only lasts for this page view */
  }
  mozgasGomb()
  mindent()
})
mozgasGomb()

// Phone menu
const menuGomb = document.querySelector<HTMLButtonElement>('.menu-gomb')
const menu = document.getElementById('menu')
function menuAllit(nyitva: boolean): void {
  menu?.classList.toggle('nyitva', nyitva)
  menuGomb?.setAttribute('aria-expanded', String(nyitva))
  if (menuGomb) menuGomb.textContent = nyitva ? 'Bezár' : 'Menü'
}
menuGomb?.addEventListener('click', () => menuAllit(!menu?.classList.contains('nyitva')))
menu?.addEventListener('click', (e) => { if ((e.target as HTMLElement).closest('a')) menuAllit(false) })
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && menu?.classList.contains('nyitva')) {
    menuAllit(false)
    menuGomb?.focus()
  }
})
