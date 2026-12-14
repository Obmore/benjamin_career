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
const jel = canvas ? jelLetrehoz(canvas, document.querySelector<HTMLElement>('.nyito-szoveg'), mozoghat) : null
jel?.indit()
csokkentett.addEventListener('change', () => { jel?.allit(); mozgasGomb() })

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
  jel?.allit()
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
