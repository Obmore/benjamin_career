import { dontesIndit } from './dontes.ts'
import { meresIndit } from './meres.ts'
import { nyitoIndit } from './nyito.ts'

const MOZGAS_KULCS = 'mozgas'
const csokkentett = window.matchMedia('(prefers-reduced-motion: reduce)')

let mozgasKi = false
try {
  mozgasKi = localStorage.getItem(MOZGAS_KULCS) === 'ki'
} catch {
  /* storage blocked: nothing is remembered */
}

const mozoghat = (): boolean => !csokkentett.matches && !mozgasKi

const nyitoElem = document.getElementById('nyito')
const nyito = nyitoElem && nyitoIndit(nyitoElem, mozoghat, () => mozgasGomb())
csokkentett.addEventListener('change', () => { nyito?.allit(); mozgasGomb() })

const dontes = document.querySelector<HTMLElement>('.dontes')
if (dontes) dontesIndit(dontes)

// "Mozgás" switch: the visitor's own choice, kept on this device only. Disabled where the picture stays still anyway.
const gomb = document.querySelector<HTMLButtonElement>('button.mozgas')
function mozgasGomb(): void {
  if (!gomb) return
  const kepes = !csokkentett.matches && nyito?.kepes() !== false
  const be = kepes && !mozgasKi
  gomb.textContent = be ? 'Mozgás: be' : 'Mozgás: ki'
  gomb.setAttribute('aria-pressed', String(be))
  gomb.disabled = !kepes
}
gomb?.addEventListener('click', () => {
  mozgasKi = !mozgasKi
  try {
    if (mozgasKi) localStorage.setItem(MOZGAS_KULCS, 'ki')
    else localStorage.removeItem(MOZGAS_KULCS)
  } catch {
    /* storage blocked: the switch then only lasts for this page view */
  }
  mozgasGomb()
  nyito?.allit()
})
mozgasGomb()

meresIndit()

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
