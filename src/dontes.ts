// The approval on the opening. In the HTML its three keys are links to the example page; with script the first and the last one decide right here.
// Nothing is sent or stored.

const KESZ = { jovahagyom: 'Jóváhagyva', elutasitom: 'Elutasítva' } as const

export function dontesIndit(doboz: HTMLElement): void {
  const eredeti = [...doboz.childNodes]
  const elem = (nev: string, szoveg: string, osztaly = ''): HTMLElement => {
    const e = document.createElement(nev)
    e.textContent = szoveg
    e.className = osztaly
    if (e instanceof HTMLButtonElement) e.type = 'button'
    return e
  }
  for (const [nev, eredmeny] of Object.entries(KESZ)) {
    const link = doboz.querySelector<HTMLElement>(`[data-dontes="${nev}"]`)
    if (!link) continue
    const gomb = elem('button', link.textContent ?? '', link.className)
    eredeti[eredeti.indexOf(link)] = gomb
    link.replaceWith(gomb)
    gomb.addEventListener('click', () => {
      const cim = elem('b', eredmeny)
      cim.tabIndex = -1
      const ujra = elem('button', 'Újrakezdem', 'gomb')
      doboz.style.minHeight = `${doboz.offsetHeight}px` // the lines keep their ends
      doboz.replaceChildren(cim, elem('p', 'A program semmit nem küld el magától. Ezen az oldalon a döntésedet sem tároljuk.'), ujra)
      cim.focus()
      ujra.addEventListener('click', () => {
        doboz.replaceChildren(...eredeti)
        doboz.style.minHeight = ''
        gomb.focus()
      })
    })
  }
}
