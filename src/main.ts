import { abrakIndit } from './abra/abrak.ts'
import { gepIndit } from './gep.ts'
import { meresIndit } from './meres.ts'
import { csokkentett, mozgasKi, mozgasValt, mozoghat } from './mozgas.ts'
import { nyitoIndit } from './nyito.ts'

const nyitoElem = document.getElementById('nyito')
const nyito = nyitoElem && nyitoIndit(nyitoElem, mozoghat, () => mozgasGomb())
if (nyitoElem) gepIndit(nyitoElem, (h) => nyito?.valtozas(h))
if (location.hash) abrakIndit()
else requestAnimationFrame(() => setTimeout(() => abrakIndit()))
csokkentett.addEventListener('change', () => { nyito?.allit(); mozgasGomb() })

// "Mozgás" switch: the visitor's own choice, kept on this device only. Disabled only where the system already asks for no motion.
const gomb = document.querySelector<HTMLButtonElement>('button.mozgas')
const allas = gomb?.querySelector('span')
function mozgasGomb(): void {
  if (!gomb) return
  const kepes = !csokkentett.matches
  const be = kepes && !mozgasKi()
  // The name stays "Mozgás"; a screen reader hears the state from aria-pressed.
  if (allas) allas.textContent = be ? ': be' : ': ki'
  gomb.setAttribute('aria-pressed', String(be))
  gomb.disabled = !kepes
}
gomb?.addEventListener('click', () => {
  mozgasValt()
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
// Every link of the header leads on the page, the name too.
document.querySelector('.fej')?.addEventListener('click', (e) => { if ((e.target as HTMLElement).closest('a')) menuAllit(false) })
// It covers the page, so it closes when the visitor taps or tabs out of the header.
for (const esemeny of ['pointerdown', 'focusin'] as const) {
  document.addEventListener(esemeny, (e) => { if (!(e.target as Element).closest('.fej')) menuAllit(false) })
}
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && menu?.classList.contains('nyitva')) {
    menuAllit(false)
    menuGomb?.focus()
  }
})
