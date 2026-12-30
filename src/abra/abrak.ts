// The cases' pictures. Each is drawn into its figure's .szinpad and works on its own; a picture that fails leaves its case's text standing.
import { allomas } from './allomas.ts'
import { forras } from './forras.ts'
import { kulcs } from './kulcs.ts'
import { meres } from './meres.ts'

const ABRAK = Object.entries({ forras, meres, allomas, kulcs })

/** One figure at a time, when the page has nothing else to do: a slow phone never waits for all of them. Who arrives at a case by its address gets them at once, so the place does not move. */
export function abrakIndit(hova = 0): void {
  for (const [k, [id, indit]] of ABRAK.entries()) {
    if (k < hova) continue
    if (!location.hash && k > hova) {
      const kovetkezo = (): void => abrakIndit(k)
      if ('requestIdleCallback' in window) requestIdleCallback(kovetkezo, { timeout: 400 })
      else setTimeout(kovetkezo, 30)
      return
    }
    const abra = document.getElementById(`abra-${id}`)
    const szinpad = abra?.querySelector<HTMLElement>('.szinpad')
    if (!abra || !szinpad) continue
    try {
      indit(szinpad)
      abra.classList.add('el')
    } catch (hiba) {
      szinpad.replaceChildren()
      console.error(hiba)
    }
  }
}
