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

export function mozgasValt(): void {
  ki = !ki
  try {
    if (ki) localStorage.setItem(KULCS, 'ki')
    else localStorage.removeItem(KULCS)
  } catch {
    /* storage blocked: the switch then only lasts for this page view */
  }
}

/** Plays an element animation and waits for it; with no motion it is over at once. */
export async function mozdul(e: Element, kockak: Keyframe[], ms: number, easing = 'ease-in-out'): Promise<void> {
  if (!mozoghat() || document.hidden) return
  await e.animate(kockak, { duration: ms, easing }).finished.catch(() => {})
}
export const varj = (ms: number): Promise<void> => new Promise((kesz) => setTimeout(kesz, mozoghat() ? ms : 0))
