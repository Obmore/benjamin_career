// Case 3: a rental station in small. A card goes to the reader, three messages run over the bus, the lock moves, and an event leaves for the queue.
// A model, not the live protocol.
import { html, kell } from '../elem.ts'
import { mozdul, varj } from '../mozgas.ts'
import { bitek, hexa, jelalak, uzenet } from './rs485.ts'

const KERDES = 0x01
const KARTYA = 0x10
const ZAR = 0x20
const HELYEK = 5
const NEVEK = ['cím', 'parancs', 'adat', 'CRC', 'CRC']
const LEPESEK = ['kérdés', 'válasz', 'utasítás']

type Pont = readonly [number, number]
interface Uzenet { szoveg: string; bajtok: number[] }

const roller = `<svg viewBox="0 0 150 130" aria-hidden="true"><g class="roller"><path d="M30 101H92L108 101M112 106 97 26M97 26 80 22M97 26l9-3" /><circle cx="30" cy="108" r="12" /><circle cx="112" cy="108" r="12" /><path class="vastag" d="M40 98H94" /></g><path class="oszlop" d="M136 122V44" /><rect class="olvaso" x="127" y="36" width="18" height="26" rx="3" /><circle class="led" cx="136" cy="74" r="5" /><path class="zar" d="M136 92H121" /><g class="kartya"><rect x="112" y="38" width="30" height="20" rx="3" /><path d="M112 45H142" /></g></svg>`
const KARTYA_JEL = '<svg class="jel" viewBox="0 0 20 14" aria-hidden="true"><rect x="1" y="1" width="18" height="12" rx="2" /><path d="M1 5.2H19" /></svg>'

const nev = (n: number): string => `${n === 1 || n === 5 ? 'az' : 'a'} ${n}. hely`
const Nev = (n: number): string => nev(n).replace('a', 'A')

export function allomas(szinpad: HTMLElement): void {
  szinpad.append(html(`
    <div class="allvany">
      <div class="helyek">${Array.from({ length: HELYEK }, (_, i) => `<div class="hely bent">${roller}<span class="szam">${i + 1}. hely</span><button type="button" class="nyomo" data-hely="${i + 1}">${KARTYA_JEL}<span></span><span class="hallhato">${i + 1}. hely</span></button></div>`).join('')}</div>
      <div class="sin" aria-hidden="true"><svg><defs><pattern id="sodrott" width="24" height="12" patternUnits="userSpaceOnUse"><path d="M0 6Q6-2 12 6T24 6M0 6Q6 14 12 6T24 6" /></pattern></defs><rect width="100%" height="12" fill="url(#sodrott)" /></svg></div>
      <div class="vezerlo"><b>Vezérlő</b><span class="allapot">Raspberry Pi</span><svg viewBox="0 0 100 16" aria-hidden="true">${Array.from({ length: 20 }, (_, i) => `<circle cx="${5 + (i % 10) * 10}" cy="${i < 10 ? 4 : 12}" r="2.2" />`).join('')}</svg></div>
      <div class="felho"><b>Azure Queue</b><div role="log" aria-label="Események"><p class="ures">Még nem jött esemény.</p><ol></ol></div></div>
      <div class="futar" aria-hidden="true">${'<i></i>'.repeat(NEVEK.length)}</div>
    </div>
    <div class="szkop">
      <div class="menet" role="group" aria-label="Az üzenetek">${LEPESEK.map((l, i) => `<button type="button" class="nyomo" data-lepes="${i}" aria-pressed="false" disabled>${i + 1}. ${l}</button>`).join('')}</div>
      <p class="irany">Vegyél ki egy rollert, és itt végignézheted a három üzenetet.</p>
      <div class="kep" aria-hidden="true"><ol class="bajtok">${NEVEK.map((n) => `<li><span>${n}</span><b></b></li>`).join('')}</ol><div class="jelek"><svg viewBox="0 0 50 40" preserveAspectRatio="none"><path class="a" /><path class="b" /></svg><i class="fedo"></i></div><span class="ny-a">A</span><span class="ny-b">B</span></div>
    </div>`))
  const helyek = [...szinpad.querySelectorAll<HTMLElement>('.hely')]
  const allvany = kell(szinpad, '.allvany')
  const sin = kell(szinpad, '.sin')
  const vezerlo = kell(szinpad, '.vezerlo')
  const felho = kell(szinpad, '.felho')
  const naplo = kell(felho, 'ol')
  const allapot = kell(szinpad, '.allapot')
  const pottyok = [...szinpad.querySelectorAll<HTMLElement>('.futar i')]
  const bajtok = [...szinpad.querySelectorAll<HTMLElement>('.bajtok li')]
  const lepesek = [...szinpad.querySelectorAll<HTMLButtonElement>('.menet button')]
  const irany = kell(szinpad, '.irany')
  const fedo = kell(szinpad, '.fedo')
  const [utA, utB] = ['.jelek .a', '.jelek .b'].map((m) => kell<SVGPathElement>(szinpad, m))
  /** The three messages of the last card: they stay, so each can be looked at again. */
  let uzenetek: Uzenet[] = []
  let dolgozik = false
  /** Cards touched while a message is on the bus wait here, in order. */
  const sorban: number[] = []

  /** What the key of a place does next. */
  const felirat = (hely: HTMLElement): void => { kell(hely, '.nyomo > span').textContent = hely.classList.contains('bent') ? 'Kiveszem' : 'Leadom' }
  function sorAllas(): void {
    // One card at a time: a place that waits for its turn takes no second one.
    helyek.forEach((h, i) => kell(h, '.nyomo').setAttribute('aria-disabled', String(sorban.includes(i + 1))))
    allapot.textContent = sorban.length ? `vár: ${sorban.join(', ')}` : 'Raspberry Pi'
    helyek.forEach((h, i) => h.classList.toggle('olvas', sorban.includes(i + 1)))
  }
  function mutat({ bajtok: u }: Uzenet): void {
    u.forEach((b, i) => { kell(bajtok[i], 'b').textContent = hexa(b) })
    const { a, b } = jelalak(bitek(u), 6, 34)
    utA.setAttribute('d', a)
    utB.setAttribute('d', b)
  }
  function lepesAllas(k: number): void {
    lepesek.forEach((l, i) => {
      l.setAttribute('aria-pressed', String(i === k))
      l.disabled = dolgozik || !uzenetek.length
    })
  }

  /** The way between a place and the controller: down its own line, along the bus, up (or down) to the controller. */
  function ut(hely: HTMLElement): Pont[] {
    const o = allvany.getBoundingClientRect()
    const [h, s, v] = [kell(hely, '.oszlop'), sin, vezerlo].map((e) => e.getBoundingClientRect())
    const y = s.top + s.height / 2 - o.top
    const folotte = v.bottom <= s.bottom
    const x = (folotte ? v.right - 28 : v.left + 30) - o.left
    const x0 = h.left + h.width / 2 - o.left
    return [[x0, h.bottom - o.top], [x0, y], [x, y], [x, (folotte ? v.bottom : v.top) - o.top]]
  }
  /** Dots along a line, one after the other, at an even speed. Only transforms move, so the page is not laid out again. */
  function fut(p: readonly Pont[], ido: number, db = pottyok.length): Promise<unknown> {
    const hossz = p.map((q, i) => (i ? Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : 0))
    const teljes = hossz.reduce((a, b) => a + b, 0) || 1
    let eddig = 0
    const kockak = p.map(([x, y], i) => ({ transform: `translate(${x}px, ${y}px)`, opacity: 1, offset: (eddig += hossz[i]) / teljes }))
    const koz = (ido * 0.24) / pottyok.length
    return Promise.all(pottyok.slice(0, db).map((e, i) => mozdul(e, kockak, ido - koz * (db - 1), { delay: koz * i })))
  }
  /** One message: its dots on the bus and its signal on the two wires, in step. */
  async function kuld(hely: HTMLElement, be: boolean, u: Uzenet, ido: number): Promise<void> {
    uzenetek.push(u)
    irany.textContent = u.szoveg
    mutat(u)
    lepesAllas(uzenetek.length - 1)
    const p = ut(hely)
    await Promise.all([
      fut(be ? p : p.reverse(), ido),
      mozdul(fedo, [{ transform: 'none' }, { transform: 'scaleX(0)' }], ido, { easing: 'linear' }),
      ...bajtok.map((b, i) => mozdul(b, [{ opacity: 0.3 }, { opacity: 1 }], ido / 5, { delay: (ido / 5) * i, fill: 'backwards' })),
    ])
  }

  // Nobody talks yet: no bytes, and nothing drives the two wires apart.
  bajtok.forEach((b) => { kell(b, 'b').textContent = '–' })
  utA.setAttribute('d', 'M0 19H50')
  utB.setAttribute('d', 'M0 21H50')
  helyek.forEach(felirat)

  szinpad.addEventListener('click', (e) => {
    const g = (e.target as Element).closest<HTMLElement>('button')
    if (g?.dataset.hely) {
      const n = Number(g.dataset.hely)
      if (sorban.includes(n)) return
      void mozdul(kell(helyek[n - 1], '.kartya'), [{ transform: 'translate(-86px, 104px)', opacity: 1 }, { transform: 'none', opacity: 1, offset: 0.55 }, { transform: 'none', opacity: 1, offset: 0.85 }, { transform: 'none', opacity: 0 }], 620)
      sorban.push(n)
      sorAllas()
      if (!dolgozik) void kezel()
    } else if (g?.dataset.lepes && !dolgozik && uzenetek.length) {
      const k = Number(g.dataset.lepes)
      irany.textContent = uzenetek[k].szoveg
      mutat(uzenetek[k])
      lepesAllas(k)
    }
  })

  // The dots know their way in pixels: when the window changes under them, the message is there at once.
  let szeles = 0
  new ResizeObserver(() => {
    if (szeles && szeles !== allvany.clientWidth) for (const p of pottyok) for (const a of p.getAnimations()) a.finish()
    szeles = allvany.clientWidth
  }).observe(allvany)

  async function kezel(): Promise<void> {
    dolgozik = true
    uzenetek = []
    irany.removeAttribute('aria-live')
    const n = sorban[0]
    // With others waiting it goes a little faster, but it can still be followed.
    const u = sorban.length > 1 ? 0.55 : 1
    const hely = helyek[n - 1]
    const bent = hely.classList.contains('bent')
    await varj(300 * u)
    // On a shared bus only the controller starts talking; a place speaks when it is asked.
    await kuld(hely, false, { szoveg: `A vezérlő sorban kérdez: ${n}. hely, van kártya?`, bajtok: uzenet(n, KERDES, 0) }, 750 * u)
    await varj(150 * u)
    await kuld(hely, true, { szoveg: `${Nev(n)} válaszol: kártyát olvasott.`, bajtok: uzenet(n, KARTYA, 0xa0 + n) }, 850 * u)
    await varj(250 * u)
    await kuld(hely, false, { szoveg: `A vezérlő utasít: ${nev(n)} zárja ${bent ? 'nyíljon ki' : 'záródjon be'}.`, bajtok: uzenet(n, ZAR, bent ? 1 : 0) }, 850 * u)
    sorban.shift()
    sorAllas()
    hely.classList.toggle('bent', !bent)
    felirat(hely)
    await varj(450 * u)
    const [o, v, f] = [allvany, vezerlo, felho].map((e) => e.getBoundingClientRect())
    const y = v.top + v.height / 2 - o.top
    await fut([[v.right - o.left, y], [f.left - o.left, y]], 260 * u, 1)
    szinpad.querySelector('.ures')?.remove()
    const sor = document.createElement('li')
    sor.innerHTML = `<time>${new Date().toLocaleTimeString('hu-HU')}</time> ${n}. hely, ${bent ? 'kiadva' : 'visszavéve'}`
    naplo.prepend(sor)
    while (naplo.childElementCount > 4) naplo.lastElementChild!.remove()
    void mozdul(sor, [{ opacity: 0, transform: 'translateX(-16px)' }, { opacity: 1, transform: 'none' }], 240, { easing: 'ease-out' })
    dolgozik = false
    lepesAllas(2)
    if (sorban.length) return void kezel()
    irany.textContent += ' Bármelyik üzenetet visszanézheted.'
    // From here on it changes only when the visitor asks for a message: then it is worth reading out.
    irany.setAttribute('aria-live', 'polite')
  }
}
