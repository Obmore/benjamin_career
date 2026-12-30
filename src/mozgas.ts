// The one answer to "may anything move?": the system's reduced-motion setting and the visitor's own switch in the footer.
const KULCS = 'mozgas'
export const csokkentett = window.matchMedia('(prefers-reduced-motion: reduce)')

let ki = false
try {
  ki = localStorage.getItem(KULCS) === 'ki'
} catch {
  /* storage blocked: nothing is remembered */
}

export const mozgasKi = (): boolean => ki
export const mozoghat = (): boolean => !csokkentett.matches && !ki
/** The stylesheet's transitions follow the same answer. */
const jelol = (): void => { document.documentElement.classList.toggle('nyugton', !mozoghat()) }
csokkentett.addEventListener('change', jelol)
jelol()

export function mozgasValt(): void {
  ki = !ki
  jelol()
  // What is on its way is there at once.
  if (ki) document.getAnimations().forEach((a) => a.finish())
  try {
    if (ki) localStorage.setItem(KULCS, 'ki')
    else localStorage.removeItem(KULCS)
  } catch {
    /* storage blocked: the switch then only lasts for this page view */
  }
}

/** Plays an element animation and waits for it; with no motion it is over at once. */
export async function mozdul(e: Element, kockak: Keyframe[], ms: number, be: KeyframeAnimationOptions = {}): Promise<void> {
  if (!mozoghat() || document.hidden) return
  await e.animate(kockak, { duration: ms, easing: 'ease-in-out', ...be }).finished.catch(() => {})
}
export const varj = (ms: number): Promise<void> => new Promise((kesz) => setTimeout(kesz, mozoghat() ? ms : 0))
let gorgo = 0
/** Ends the glide below: the page stays where it is now. */
export const gorgesVege = (): void => { cancelAnimationFrame(gorgo) }
for (const e of ['wheel', 'touchstart', 'keydown']) addEventListener(e, gorgesVege, { passive: true })
/**
 * Glides down until the element is in sight, with some room under it. Not the browser's own smooth scrolling: that one cannot be
 * called off, and a fast hand that presses the next key on the way would be carried past the place the page then shows.
 */
export function lathatora(e: Element, ala: number): void {
  const ut = e.getBoundingClientRect().bottom + ala - innerHeight
  if (ut <= 0) return
  gorgesVege()
  const honnan = scrollY
  const kezd = performance.now()
  const lep = (most: number): void => {
    const t = mozoghat() ? Math.min(1, Math.max(0, most - kezd) / 350) : 1
    scrollTo({ top: honnan + ut * (1 - (1 - t) ** 3), behavior: 'instant' })
    if (t < 1) gorgo = requestAnimationFrame(lep)
  }
  gorgo = requestAnimationFrame(lep)
}
/** A larger change of the page: the browser carries every part over from its old place to the new one. */
export function atmenet(valtoztat: () => void): void {
  if (!mozoghat() || document.hidden || !document.startViewTransition) return valtoztat()
  // Skipped (a second change, a hidden tab): the change itself is made all the same.
  document.startViewTransition(valtoztat).ready.catch(() => {})
}
