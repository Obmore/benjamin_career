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
    gomb.focus()
  })

  // The part that crosses the line a third of the way down is the one being read.
  const figyelo = new IntersectionObserver((sorok) => {
    for (const s of sorok) {
      const link = menu.querySelector(`a[href="#${s.target.id}"]`)
      if (s.isIntersecting) link?.setAttribute('aria-current', 'true')
      else link?.removeAttribute('aria-current')
    }
  }, { rootMargin: '-33% 0px -66% 0px' })
  for (const a of menu.querySelectorAll('a')) {
    const resz = document.querySelector(a.hash)
    if (resz) figyelo.observe(resz)
  }
}
