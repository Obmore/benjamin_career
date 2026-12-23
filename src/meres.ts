// The visit counter's page side. It sends single words from src/lepesek.ts ("latta-palya") and nothing else: no cookie, no identifier,
// nothing that links two words to one visitor. A browser that asks not to be tracked, or a visitor who switched it off, sends nothing.
import { KATTINTASOK, LEPESEK } from './lepesek.ts'

/** The counter's address, from vite.config.ts. Empty: the page counts nothing. */
declare const __MERES_CIM__: string

/** A part counts as seen after this long on screen, so jumping past it from the menu does not count. */
const LATTA_MS = 1000
const KULCS = 'meres'

/** The visitor's own choice, kept on this device only (the switch is on /adatvedelem/). */
export function kikapcsolva(): boolean {
  try {
    return localStorage.getItem(KULCS) === 'ki'
  } catch {
    return false
  }
}

/** False when the browser cannot remember the choice. */
export function kapcsol(ki: boolean): boolean {
  try {
    if (ki) localStorage.setItem(KULCS, 'ki')
    else localStorage.removeItem(KULCS)
    return true
  } catch {
    return false
  }
}

/** Do Not Track or Global Privacy Control. */
export const bongeszoTiltja = (): boolean =>
  navigator.doNotTrack === '1' || (navigator as { globalPrivacyControl?: boolean }).globalPrivacyControl === true

function kuld(uzenet: string): void {
  // keepalive: the message survives leaving the page. A failed one is lost: the page never waits for the counter.
  fetch(__MERES_CIM__, { method: 'POST', body: uzenet, keepalive: true, credentials: 'omit', referrerPolicy: 'origin' }).catch(() => {})
}

export function meresIndit(): void {
  if (!__MERES_CIM__ || kikapcsolva() || bongeszoTiltja()) return
  // A tab opened in the background counts when it is first looked at.
  if (document.hidden) document.addEventListener('visibilitychange', indul, { once: true })
  else indul()
}

function indul(): void {
  const elkuldve = new Set<string>()
  const egyszer = (uzenet: string): void => {
    if (elkuldve.has(uzenet)) return
    elkuldve.add(uzenet)
    kuld(uzenet)
  }
  egyszer('nyitas')

  let utolso = 'semmi'
  let tovabbment = false
  const varo = new Map<string, number>()
  const latszik = new Set<string>()
  const figyel = (id: string): void => {
    clearTimeout(varo.get(id))
    if (!latszik.has(id) || document.hidden) return
    varo.set(id, window.setTimeout(() => {
      utolso = id
      egyszer(`latta-${id}`)
    }, LATTA_MS))
  }

  // On screen: half of the part is visible, or it fills half of the screen (the cases are taller than a phone).
  const figyelo = new IntersectionObserver((valtozasok) => {
    for (const v of valtozasok) {
      const id = (v.target as HTMLElement).dataset.lepes!
      const eleg = v.intersectionRatio >= 0.5 || v.intersectionRect.height >= (v.rootBounds?.height ?? innerHeight) / 2
      if (eleg === latszik.has(id)) continue
      if (eleg) latszik.add(id)
      else latszik.delete(id)
      figyel(id)
    }
  }, { threshold: Array.from({ length: 41 }, (_, i) => i / 40) })
  for (const [id] of LEPESEK) {
    const elem = id === 'nyito' ? document.querySelector<HTMLElement>('.nyito-szoveg') : id === 'munka' ? document.querySelector<HTMLElement>('.munka') : document.getElementById(id)
    if (!elem) continue
    elem.dataset.lepes = id
    figyelo.observe(elem)
  }

  document.addEventListener('click', (e) => {
    const link = (e.target as Element).closest('a')
    for (const k of KATTINTASOK) {
      if (!link?.matches(k.minta)) continue
      egyszer(`katt-${k.nev}`)
      if (k.tovabb) tovabbment = true
    }
  })

  // Leaving is only known as "the tab went out of sight": looking at it again takes the message back.
  let ki = ''
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && !tovabbment) kuld(`ki-${(ki = utolso)}`)
    else if (!document.hidden && ki) {
      kuld(`vissza-${ki}`)
      ki = ''
    }
    for (const id of latszik) figyel(id)
  })
}
