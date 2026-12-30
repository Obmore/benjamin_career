// Case 5: a photon is a dot. White ones become the key, rings are wrong bits, the faint ones were measured in the wrong basis and are dropped.
import { html, kell, szamKi } from '../elem.ts'
import { fotonok, hibas, titkosResz } from './bb84.ts'

const HATAR = 0.11
/** The curve's box: error rate 0..30% across, secret part 0..1 up. */
const [SZ, M, QMAX] = [300, 120, 0.3]

export function kulcs(szinpad: HTMLElement): void {
  const pontok = Array.from({ length: 121 }, (_, i) => (i / 120) * QMAX)
  const gorbe = pontok.map((q, i) => `${i ? 'L' : 'M'}${((q / QMAX) * SZ).toFixed(1)} ${(M - titkosResz(q) * M).toFixed(1)}`).join('')
  szinpad.append(html(`
    <canvas role="img" aria-label="A kiküldött fotonok pontokként"></canvas>
    <ul class="jelmagyarazat"><li><i class="k"></i>kulcsbit</li><li><i class="h"></i>hibás bit</li><li><i class="e"></i>eldobva, mert a küldő és a vevő más bázist választott</li></ul>
    <div class="pult">
      <label class="csuszka" for="zaj">Zaj a vonalon <output for="zaj"></output><input id="zaj" type="range" min="0" max="50" value="8" aria-describedby="zaj-magyarazat" /><small id="zaj-magyarazat">Ennyi foton veszti el az állapotát. A fele véletlenül így is jó bitet ad.</small></label>
      <label class="jelolo"><input id="kem" type="checkbox" /><span>Valaki lehallgatja a vonalat</span></label>
      <div class="kijelzo"><p><b class="qber"></b><span>hibaarány</span></p><p><b class="hossz"></b><span>titkos bit marad</span></p></div>
      <svg class="gorbe" viewBox="-4 -8 ${SZ + 8} ${M + 34}" aria-hidden="true"><path class="tengely" d="M0 ${M}H${SZ}" /><path class="hatar" d="M${(HATAR / QMAX) * SZ} 0V${M}" /><path class="ut" d="${gorbe}" /><circle r="6" /><text x="${(HATAR / QMAX) * SZ + 8}" y="12">11%: innen nincs kulcs</text><text x="0" y="${M + 20}">hibaarány 0%</text><text x="${SZ}" y="${M + 20}" text-anchor="end">30%</text></svg>
    </div>
    <p class="itelet" role="status"></p>`))
  const vaszon = kell<HTMLCanvasElement>(szinpad, 'canvas')
  const zaj = kell<HTMLInputElement>(szinpad, '#zaj')
  const kem = kell<HTMLInputElement>(szinpad, '#kem')
  const itelet = kell(szinpad, '.itelet')
  const jel = kell(szinpad, '.gorbe circle')
  let foton = fotonok(0)

  function rajz(): void {
    const w = vaszon.clientWidth
    const h = vaszon.clientHeight
    const c = vaszon.getContext('2d')
    if (!w || !h || !c) return
    const dpr = Math.min(devicePixelRatio || 1, 2)
    vaszon.width = Math.round(w * dpr)
    vaszon.height = Math.round(h * dpr)
    c.scale(dpr, dpr)
    const koz = w < 600 ? 9 : 11
    const oszlop = Math.floor(w / koz)
    const db = oszlop * Math.floor(h / koz)
    if (foton.length !== db) foton = fotonok(db)
    const z = Number(zaj.value) / 100
    let jo = 0
    let rossz = 0
    c.fillStyle = c.strokeStyle = '#fff'
    c.lineWidth = 1.3
    foton.forEach((f, i) => {
      const x = ((i % oszlop) + 0.5) * koz + (w - oszlop * koz) / 2
      const y = (Math.floor(i / oszlop) + 0.5) * koz
      const hiba = f.egyezik && hibas(f, z, kem.checked)
      if (f.egyezik) hiba ? rossz++ : jo++
      c.globalAlpha = f.egyezik ? 1 : 0.28
      c.beginPath()
      c.arc(x, y, hiba ? koz * 0.33 : f.egyezik ? koz * 0.24 : koz * 0.12, 0, 6.2832)
      hiba ? c.stroke() : c.fill()
    })
    const q = rossz / (jo + rossz)
    const marad = Math.floor((jo + rossz) * titkosResz(q))
    kell(szinpad, 'output').textContent = `${zaj.value}%`
    zaj.setAttribute('aria-valuetext', `${zaj.value} százalék`)
    kell(szinpad, '.qber').textContent = `${szamKi(q * 100, 1)}%`
    kell(szinpad, '.hossz').textContent = szamKi(marad)
    jel.setAttribute('cx', String((Math.min(q, QMAX) / QMAX) * SZ))
    jel.setAttribute('cy', String(M - titkosResz(q) * M))
    itelet.className = `itelet ${marad ? 'rendben' : 'all'}`
    itelet.textContent = marad
      ? `Van titkos kulcs: ${szamKi(db)} fotonból ${szamKi(jo + rossz)} bit marad meg, ebből ${szamKi(marad)} titkos.`
      : kem.checked ? 'Nincs kulcs. A lehallgató egymaga is minden negyedik bitet elrontja, és ezzel leleplezi magát.' : 'Nincs kulcs. Ekkora hibánál a lehallgató már túl sokat tudhat a bitekből.'
  }
  szinpad.addEventListener('input', rajz)
  // A finger that lands on the slider but scrolls the page must not leave the noise changed.
  let elotte = zaj.value
  zaj.addEventListener('pointerdown', () => { elotte = zaj.value })
  zaj.addEventListener('pointercancel', () => setTimeout(() => { zaj.value = elotte; rajz() }))
  new ResizeObserver(rajz).observe(vaszon)
}
