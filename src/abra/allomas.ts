// Case 3: a rental station in small. A card goes over the bus to the controller, the lock opens, and an event leaves for the queue. A model, not the live protocol.
import { html, kell } from '../elem.ts'
import { mozdul, varj } from '../mozgas.ts'
import { bitek, hexa, jelalak, uzenet } from './rs485.ts'

const KERDES = 0x01
const KARTYA = 0x10
const ZAR = 0x20
const HELYEK = 5
const NEVEK = ['cím', 'parancs', 'adat', 'CRC', 'CRC']

const roller = `<svg viewBox="0 0 150 130" aria-hidden="true"><g class="roller"><path d="M30 101H92L108 101M112 106 97 26M97 26 80 22M97 26l9-3" /><circle cx="30" cy="108" r="12" /><circle cx="112" cy="108" r="12" /><path class="vastag" d="M40 98H94" /></g><path class="oszlop" d="M136 122V44" /><rect class="olvaso" x="127" y="36" width="18" height="26" rx="3" /><circle class="led" cx="136" cy="74" r="5" /><path class="zar" d="M136 92H121" /></svg>`

export function allomas(szinpad: HTMLElement): void {
  szinpad.append(html(`
    <div class="allvany">
      <div class="helyek">${Array.from({ length: HELYEK }, (_, i) => `<div class="hely bent">${roller}<button type="button" class="gomb" data-hely="${i + 1}" aria-label="${i + 1}. hely: kártya érintése">${i + 1}. hely</button></div>`).join('')}</div>
      <div class="sin" aria-hidden="true"><svg><defs><pattern id="sodrott" width="24" height="12" patternUnits="userSpaceOnUse"><path d="M0 6Q6-2 12 6T24 6M0 6Q6 14 12 6T24 6" /></pattern></defs><rect width="100%" height="12" fill="url(#sodrott)" /></svg><i class="csomag"></i></div>
      <div class="vezerlo"><b>Vezérlő</b><span class="allapot">Raspberry Pi</span><svg viewBox="0 0 100 16" aria-hidden="true">${Array.from({ length: 20 }, (_, i) => `<circle cx="${5 + (i % 10) * 10}" cy="${i < 10 ? 4 : 12}" r="2.2" />`).join('')}</svg></div>
      <div class="felho"><b>Azure Queue</b><div role="log" aria-label="Események"><p class="ures">Még nem jött esemény.</p><ol></ol></div></div>
    </div>
    <div class="szkop" aria-hidden="true"><p class="irany"></p><div class="kep"><ol class="bajtok"></ol><svg viewBox="0 0 50 40" preserveAspectRatio="none"><path class="a" /><path class="b" /></svg><span class="ny-a">A</span><span class="ny-b">B</span></div></div>`))
  const helyek = [...szinpad.querySelectorAll<HTMLElement>('.hely')]
  const csomag = kell(szinpad, '.csomag')
  const sin = kell(szinpad, '.sin')
  const naplo = kell(szinpad, '.felho ol')
  const kep = kell(szinpad, '.szkop .kep')
  const irany = kell(szinpad, '.irany')
  let dolgozik = false
  /** Cards touched while a message is on the bus wait here, in order. */
  const sorban: number[] = []
  const allapot = kell(szinpad, '.allapot')
  const nev = (n: number): string => `${n === 1 || n === 5 ? 'az' : 'a'} ${n}. hely`
  const Nev = (n: number): string => nev(n).replace('a', 'A')
  function sorAllas(): void {
    allapot.textContent = sorban.length ? `sorban: ${sorban.join(', ')}` : 'Raspberry Pi'
    helyek.forEach((h, i) => h.classList.toggle('olvas', sorban.includes(i + 1)))
  }

  function szkop(szoveg: string, u: number[], ido = 700): Promise<void> {
    irany.textContent = szoveg
    kell(kep, '.bajtok').replaceChildren(html(u.map((b, i) => `<li><span>${NEVEK[i]}</span>${hexa(b)}</li>`).join('')))
    const { a, b } = jelalak(bitek(u), 6, 34)
    kell(kep, '.a').setAttribute('d', a)
    kell(kep, '.b').setAttribute('d', b)
    return mozdul(kell(kep, 'svg'), [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], ido, 'linear')
  }
  /** Runs the message along the bus between a place and the controller. */
  async function fut(hely: HTMLElement, be: boolean, ido = 700): Promise<void> {
    const s = sin.getBoundingClientRect()
    const h = hely.getBoundingClientRect()
    const t = [`translateX(${h.left + h.width * 0.9 - s.left}px)`, `translateX(${s.width - 34}px)`]
    csomag.hidden = false
    await mozdul(csomag, (be ? t : t.reverse()).map((transform) => ({ transform })), ido)
    csomag.hidden = true
  }

  csomag.hidden = true
  irany.textContent = 'Így néz ki egy üzenet a két vezetéken. Érints kártyát, és elindul.'
  const minta = irany.textContent
  void szkop(minta, uzenet(3, KARTYA, 0xa3))

  szinpad.addEventListener('click', (e) => {
    const g = (e.target as Element).closest<HTMLElement>('[data-hely]')
    if (!g) return
    sorban.push(Number(g.dataset.hely))
    sorAllas()
    if (!dolgozik) void kezel()
  })

  async function kezel(): Promise<void> {
    dolgozik = true
    const n = sorban[0]
    // A longer queue moves faster, so nobody has to wait it out.
    const u = 1 / Math.min(3, sorban.length)
    const hely = helyek[n - 1]
    const bent = hely.classList.contains('bent')
    // On a shared bus only the controller starts talking; a place speaks when it is asked.
    await Promise.all([szkop(`A vezérlő sorban kérdez: ${n}. hely, van kártya?`, uzenet(n, KERDES, 0), 450 * u), fut(hely, false, 450 * u)])
    await varj(120 * u)
    await Promise.all([szkop(`${Nev(n)} válaszol: kártyát olvasott.`, uzenet(n, KARTYA, 0xa0 + n), 700 * u), fut(hely, true, 700 * u)])
    sorban.shift()
    sorAllas()
    await varj(180 * u)
    await Promise.all([szkop(`A vezérlő utasít: ${nev(n)} ${bent ? 'nyissa' : 'zárja'} a zárat.`, uzenet(n, ZAR, bent ? 1 : 0), 700 * u), fut(hely, false, 700 * u)])
    hely.classList.toggle('bent', !bent)
    await varj(300 * u)
    szinpad.querySelector('.ures')?.remove()
    const sor = document.createElement('li')
    sor.innerHTML = `<time>${new Date().toLocaleTimeString('hu-HU')}</time> ${n}. hely, ${bent ? 'kiadva' : 'visszavéve'}`
    naplo.prepend(sor)
    while (naplo.childElementCount > 4) naplo.lastElementChild!.remove()
    void mozdul(sor, [{ opacity: 0, transform: 'translateX(-24px)' }, { opacity: 1, transform: 'none' }], 260)
    dolgozik = false
    if (sorban.length) void kezel()
  }
}
