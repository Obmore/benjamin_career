// Case 5: a photon is a dot. White ones become the key, rings are wrong bits, the faint ones were measured in the wrong basis and are dropped.
import { html, kell, szamKi } from '../elem.ts'
import { mozoghat } from '../mozgas.ts'
import { fotonok, hibas, titkosResz } from './bb84.ts'

const HATAR = 0.11
/** The curve's box: error rate 0..40% across, secret part 0..1 up. */
const [SZ, M, QMAX] = [300, 120, 0.4]
/** How long a bit takes to turn (ms), and how long the listener needs from the first photon to the last. */
const FORDUL = 180
const VEGIG = 420

export function kulcs(szinpad: HTMLElement): void {
  const pontok = Array.from({ length: 121 }, (_, i) => (i / 120) * QMAX)
  const gorbe = pontok.map((q, i) => `${i ? 'L' : 'M'}${((q / QMAX) * SZ).toFixed(1)} ${(M - titkosResz(q) * M).toFixed(1)}`).join('')
  szinpad.append(html(`
    <canvas role="img" aria-label="A kiküldött fotonok pontokként"></canvas>
    <ul class="jelmagyarazat"><li><i class="k"></i>kulcsbit</li><li><i class="h"></i>hibás bit</li><li><i class="e"></i>eldobva, mert a küldő és a vevő más bázist választott</li></ul>
    <div class="pult">
      <label class="csuszka" for="zaj">Zaj a vonalon <output for="zaj"></output><input id="zaj" type="range" autocomplete="off" min="0" max="50" value="8" aria-describedby="zaj-magyarazat" /><small id="zaj-magyarazat">Ennyi foton veszti el az állapotát. A fele véletlenül így is jó bitet ad.</small></label>
      <label class="jelolo"><input id="kem" type="checkbox" autocomplete="off" /><span>Valaki lehallgatja a vonalat</span></label>
      <div class="kijelzo"><p><b class="qber"></b><span>hibaarány</span></p><p><b class="hossz"></b><span>titkos bit marad</span></p></div>
      <svg class="gorbe" viewBox="-4 -26 ${SZ + 8} ${M + 52}" aria-hidden="true"><path class="tengely" d="M0 ${M}H${SZ}" /><path class="hatar" d="M${(HATAR / QMAX) * SZ} 0V${M}" /><path class="ut" d="${gorbe}" /><circle r="5.5" /><text x="0" y="-11">titkos rész</text><text x="${(HATAR / QMAX) * SZ + 8}" y="12">11%: innen nincs kulcs</text><text x="0" y="${M + 20}">hibaarány 0%</text><text x="${SZ}" y="${M + 20}" text-anchor="end">40%</text></svg>
    </div>
    <p class="itelet"></p><p class="hallhato" role="status"></p>`))
  const vaszon = kell<HTMLCanvasElement>(szinpad, 'canvas')
  const c = vaszon.getContext('2d')!
  const zaj = kell<HTMLInputElement>(szinpad, '#zaj')
  const kem = kell<HTMLInputElement>(szinpad, '#kem')
  const [kiZaj, kiHiba, kiBit, itelet, hallhato, jel] = ['output', '.qber', '.hossz', '.itelet', '[role=status]', '.gorbe circle'].map((m) => kell(szinpad, m))
  let foton = fotonok(0)
  /** The grid: columns, the distance of two photons, the left margin. */
  let [oszlop, koz, bal] = [1, 11, 0]
  /** For each kept photon: whether it is wrong now, and when it starts to turn (ms). */
  let hiba = new Uint8Array()
  let indul = new Float64Array()
  /** The ones that are turning now. */
  const fordul = new Set<number>()
  /** The error rate the mark on the curve shows, and the one it goes to. */
  const mutato = { most: 0, cel: 0 }
  let keret = 0
  let elozo = 0
  let szolna: ReturnType<typeof setTimeout>

  /** One photon in its own cell. `h`: 0 a key bit, 1 a wrong one, between the two it is turning: the dot empties into a ring, swelling a little halfway, so the eye finds what has just changed. */
  function pont(i: number, h: number): void {
    const x = ((i % oszlop) + 0.5) * koz + bal
    const y = (Math.floor(i / oszlop) + 0.5) * koz
    c.beginPath()
    c.arc(x, y, foton[i].egyezik ? koz * (0.24 + 0.09 * h + 0.16 * Math.sin(h * Math.PI)) : koz * 0.12, 0, 6.2832)
    c.globalAlpha = foton[i].egyezik ? 1 - h : 0.28
    if (h < 1) c.fill()
    c.globalAlpha = 1
    if (h > 0) c.stroke()
  }
  /** Draws again only the photons that are turning. */
  function fordit(most: number): void {
    for (const i of fordul) {
      const t = (most - indul[i]) / FORDUL
      if (t < 0) continue
      const h = Math.min(1, t)
      c.clearRect((i % oszlop) * koz + bal, Math.floor(i / oszlop) * koz, koz, koz)
      pont(i, hiba[i] ? h : 1 - h)
      if (t >= 1) fordul.delete(i)
    }
  }
  function jelol(): void {
    const q = Math.min(mutato.most, QMAX)
    jel.setAttribute('transform', `translate(${((q / QMAX) * SZ).toFixed(1)} ${(M - titkosResz(q) * M).toFixed(1)})`)
  }
  function kocka(most: number): void {
    const dt = Math.min(50, most - (elozo || most))
    elozo = most
    fordit(most)
    // The mark travels along the curve, never across it.
    mutato.most += (mutato.cel - mutato.most) * (1 - Math.exp(-dt / 90))
    const kozel = Math.abs(mutato.cel - mutato.most) < 0.0005
    if (kozel) mutato.most = mutato.cel
    jelol()
    keret = fordul.size || !kozel ? requestAnimationFrame(kocka) : 0
    if (!keret) elozo = 0
  }

  /** The new state of every photon. With a listener they turn one column after the other, as they pass. */
  function szamol(vegig: boolean, azonnal = false): void {
    const z = Number(zaj.value) / 100
    const mozog = mozoghat() && !azonnal
    const most = performance.now()
    let [jo, rossz] = [0, 0]
    foton.forEach((f, i) => {
      if (!f.egyezik) return
      const h = Number(hibas(f, z, kem.checked))
      h ? rossz++ : jo++
      if (h === hiba[i]) return
      hiba[i] = h
      // Turned back halfway: it goes back from where it was.
      indul[i] = !mozog ? -FORDUL : fordul.has(i) ? 2 * most - indul[i] - FORDUL : most + (vegig ? ((i % oszlop) / oszlop) * VEGIG : 0)
      fordul.add(i)
    })
    const q = rossz / (jo + rossz)
    const marad = Math.floor((jo + rossz) * titkosResz(q))
    mutato.cel = Math.min(q, QMAX)
    if (!mozog) mutato.most = mutato.cel
    kiZaj.textContent = `${zaj.value}%`
    zaj.setAttribute('aria-valuetext', `${zaj.value} százalék`)
    zaj.style.setProperty('--z', String(Number(zaj.value) / Number(zaj.max)))
    kiHiba.textContent = `${szamKi(q * 100, 1)}%`
    kiBit.textContent = szamKi(marad)
    itelet.className = `itelet ${marad ? 'rendben' : 'all'}`
    itelet.textContent = marad
      ? `Van titkos kulcs: ${szamKi(foton.length)} fotonból ${szamKi(jo + rossz)} bit marad meg, ebből ${szamKi(marad)} titkos.`
      : kem.checked ? 'Nincs kulcs. A lehallgató egymaga is minden negyedik bitet elrontja, és ezzel leleplezi magát.' : 'Nincs kulcs. Ekkora hibánál a lehallgató már túl sokat tudhat a bitekből.'
    // A screen reader hears where the slider stopped, not every step on the way.
    clearTimeout(szolna)
    if (!azonnal) szolna = setTimeout(() => { hallhato.textContent = itelet.textContent }, 500)
    keret ||= requestAnimationFrame(kocka)
  }
  function meretez(): void {
    const w = vaszon.clientWidth
    const h = vaszon.clientHeight
    if (!w || !h) return
    const dpr = Math.min(devicePixelRatio || 1, 2)
    vaszon.width = Math.round(w * dpr)
    vaszon.height = Math.round(h * dpr)
    c.scale(dpr, dpr)
    koz = w < 600 ? 9 : 11
    oszlop = Math.floor(w / koz)
    bal = (w - oszlop * koz) / 2
    const db = oszlop * Math.floor(h / koz)
    if (foton.length !== db) {
      foton = fotonok(db)
      hiba = new Uint8Array(db)
      indul = new Float64Array(db)
    }
    c.fillStyle = c.strokeStyle = '#fff'
    c.lineWidth = 1.3
    szamol(false, true)
    fordul.clear()
    foton.forEach((_, i) => pont(i, hiba[i]))
    jelol()
  }
  szinpad.addEventListener('input', (e) => szamol(e.target === kem))
  // A finger that lands on the slider but scrolls the page must not leave the noise changed.
  let elotte = zaj.value
  zaj.addEventListener('pointerdown', () => { elotte = zaj.value })
  zaj.addEventListener('pointercancel', () => setTimeout(() => { zaj.value = elotte; szamol(false) }))
  new ResizeObserver(meretez).observe(vaszon)
}
