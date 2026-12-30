// Case 1: a number may only leave if it is in the data, and it shows where it came from. Invented data, the principle only.
import { html, kell, lepteto, szamBe, szamKi } from '../elem.ts'

const NAPOK = [
  ['H', 'hétfő', 38.2], ['K', 'kedd', 39.6], ['Sze', 'szerda', 41.8], ['Cs', 'csütörtök', 40.3],
  ['P', 'péntek', 37.9], ['Szo', 'szombat', 29.4], ['V', 'vasárnap', 27.3],
] as const
const JO = 2

export function forras(szinpad: HTMLElement): void {
  const max = Math.max(...NAPOK.map((n) => n[2]))
  szinpad.append(html(`
    <div class="lap">
      <p class="halk">Kérdés</p>
      <p class="kerdez">Melyik nap volt a múlt héten a legnagyobb a fogyasztás?</p>
      <p class="halk">Az agent válasza</p>
      <p class="felel">Szerdán, ${lepteto('valasz-szam', 'A válaszban szereplő szám', szamKi(NAPOK[JO][2], 1), 'decimal')} MWh.</p>
      <p class="itelet" role="status"></p>
    </div>
    <svg class="kotes" aria-hidden="true"><path /></svg>
    <div><ol class="oszlopok" aria-label="Fogyasztás naponta, MWh">${NAPOK.map(([r, h, n]) => `<li><b>${szamKi(n, 1)}</b><i></i><span aria-hidden="true">${r}</span><span class="hallhato">${h}</span></li>`).join('')}</ol><p class="halk egyseg" aria-hidden="true">Fogyasztás naponta, MWh</p></div>`))
  // Set here, not in the markup: the page's security policy refuses style attributes.
  szinpad.querySelectorAll<HTMLElement>('.oszlopok i').forEach((o, i) => o.style.setProperty('--m', (NAPOK[i][2] / max).toFixed(3)))
  const mezo = kell<HTMLInputElement>(szinpad, 'input')
  const itelet = kell(szinpad, '.itelet')
  const ut = kell<SVGPathElement>(szinpad, 'path')
  const oszlopok = [...szinpad.querySelectorAll('.oszlopok li')]

  function rajz(): void {
    const n = szamBe(mezo.value)
    const i = NAPOK.findIndex((x) => x[2] === n)
    oszlopok.forEach((o, k) => o.classList.toggle('talalt', k === i))
    itelet.className = `itelet ${i === JO ? 'rendben' : 'all'}`
    itelet.textContent = i < 0
      ? 'Megállt. Ez a szám nincs az adatokban, a válasz nem megy ki.'
      : i === JO ? 'Kimehet. A forrása a szerdai adat.' : `Megállt. Ez a ${NAPOK[i][1]}i adat, a válasz pedig szerdát ír.`
    if (i < 0) return ut.removeAttribute('d')
    const o = szinpad.getBoundingClientRect()
    const a = mezo.parentElement!.getBoundingClientRect()
    const c = kell(oszlopok[i], 'b').getBoundingClientRect()
    const [x1, y1, x2, y2] = [a.right - o.left + 4, a.top + a.height / 2 - o.top, c.left + c.width / 2 - o.left, c.top - o.top - 8]
    const g = kell(szinpad, '.oszlopok').getBoundingClientRect().left - o.left - 40
    const teto = kell(oszlopok[JO], 'b').getBoundingClientRect().top - o.top - 30
    // Side by side the line runs over the columns to its own; stacked it drops from the number to it.
    ut.setAttribute('d', c.left > a.right
      ? `M${x1} ${y1} C${g} ${y1} ${g - 20} ${teto} ${g + 40} ${teto} L${x2 - 26} ${teto} Q${x2} ${teto} ${x2} ${y2}`
      : `M${a.left + a.width / 2 - o.left} ${a.bottom - o.top + 4} C${a.left + a.width / 2 - o.left} ${y2 - 30} ${x2} ${y2 - 60} ${x2} ${y2}`)
  }
  mezo.addEventListener('input', rajz)
  szinpad.addEventListener('click', (e) => {
    const g = (e.target as Element).closest<HTMLElement>('[data-lep]')
    if (!g) return
    mezo.value = szamKi(Math.max(0, Math.round((szamBe(mezo.value) ?? 0) * 10 + Number(g.dataset.lep)) / 10), 1)
    rajz()
  })
  new ResizeObserver(rajz).observe(szinpad)
  void document.fonts.ready.then(rajz)
}
