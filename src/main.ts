import { abrakIndit } from './abra/abrak.ts'
import { fejIndit } from './fej.ts'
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
  if (allas) allas.textContent = be ? ': be' : kepes ? ': ki' : ': ki, a készüléked kérésére'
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
fejIndit()

// The address for those whose browser has no mail program behind the main key.
const masol = document.querySelector<HTMLButtonElement>('.masol')
if (masol && navigator.clipboard) {
  masol.hidden = false
  const hir = masol.nextElementSibling!
  let vissza: ReturnType<typeof setTimeout>
  masol.addEventListener('click', async () => {
    const ok = await navigator.clipboard.writeText(masol.dataset.cim!).then(() => true, () => false)
    masol.textContent = ok ? 'Kimásolva' : 'Nem sikerült'
    // Read out from its own place: on the key itself the label's return would be read out too.
    hir.textContent = masol.textContent
    clearTimeout(vissza)
    vissza = setTimeout(() => { masol.textContent = 'Kimásolom'; hir.textContent = '' }, 2500)
  })
}
