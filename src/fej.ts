// The header: the phone menu, and which part of the page is being read.
export function fejIndit(): void {
  const fej = document.querySelector<HTMLElement>('.fej')
  const gomb = fej?.querySelector<HTMLButtonElement>('.menu-gomb')
  const menu = fej?.querySelector<HTMLElement>('.menu')
  if (!fej || !gomb || !menu) return

  function allit(nyitva: boolean): void {
    if (menu!.classList.toggle('nyitva', nyitva) === (gomb!.getAttribute('aria-expanded') === 'true')) return
    gomb!.setAttribute('aria-expanded', String(nyitva))
    gomb!.textContent = nyitva ? 'Bezár' : 'Menü'
  }
  gomb.addEventListener('click', () => allit(!menu.classList.contains('nyitva')))
  // Every link of the header leads on the page, the name too.
  fej.addEventListener('click', (e) => { if ((e.target as HTMLElement).closest('a')) allit(false) })
  // It covers the page, so it closes when the visitor taps or tabs out of the header.
  for (const esemeny of ['pointerdown', 'focusin'] as const) {
    document.addEventListener(esemeny, (e) => { if (!fej.contains(e.target as Node)) allit(false) })
  }
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !menu.classList.contains('nyitva')) return
    allit(false)
    gomb.focus({ preventScroll: true })
  })

  // The part that crosses the line a third of the way down is the one being read. The last one may be too short to get there: the footer in sight speaks for it.
  const linkek = [...menu.querySelectorAll('a')]
  const lab = document.querySelector('.lab')
  let olvasott: string | undefined
  let vegen = false
  const figyel = (cel: (Element | null)[], margo: string, valt: (s: IntersectionObserverEntry) => void): void => {
    const f = new IntersectionObserver((sorok) => {
      sorok.forEach(valt)
      const most = vegen ? linkek.at(-1)!.hash : olvasott
      for (const a of linkek) a.hash === most ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')
    }, { rootMargin: margo })
    for (const e of cel) if (e) f.observe(e)
  }
  figyel(linkek.map((a) => document.querySelector(a.hash)), '-33% 0px -66% 0px', ({ isIntersecting, target }) => {
    if (isIntersecting) olvasott = `#${target.id}`
    else if (olvasott === `#${target.id}`) olvasott = undefined
  })
  figyel([lab], '0px', (s) => { vegen = s.isIntersecting })
}
