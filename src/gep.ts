// The opening as a working thing: the visitor settles the three points where the system stopped. The AI's reading is a recording,
// the checks run here, with the code of the example page (virtual:ellenorzo). Nothing is sent anywhere.
import eset, { type Valtozasok } from 'virtual:eset'
import { count, draft, edit, money, netPrice } from 'virtual:ellenorzo'
import { html, kell, kijeloli, lepteto, szamBe } from './elem.ts'
import { atmenet, gorgesVege, lathatora, mozdul } from './mozgas.ts'

const { lines, products, discount, run } = eset
const KERDEZ = 2
/** Short on stock: all of it in two deliveries, or only what is there. */
const KESZLET = 3
/** Sold in packs only: the next full pack. */
const CSOMAG = 4
const OSZLOP = window.matchMedia('(max-width: 1279px)')

export function gepIndit(nyito: HTMLElement, valtozott: (hullam?: { x: number; y: number }) => void): void {
  const doboz = kell(nyito, '.dontes')
  const hir = kell(nyito, '#gep-hir')
  const tetelek = [...nyito.querySelectorAll<HTMLElement>('.tetel')]
  const eredeti = tetelek.map((t) => t.innerHTML)
  /** The checks that wait for a person, by the recorded line's number. */
  const nyitott = tetelek.filter((t) => t.dataset.kerdes).map((t) => Number(t.dataset.sorok))
  const sora = (i: number): HTMLElement => tetelek.find((t) => t.dataset.sorok === String(i))!

  const { pack } = products[lines[CSOMAG].sku!]
  const jo = Math.ceil(lines[CSOMAG].quantity! / pack) * pack

  /** The products that fit the open question, without the name they share. */
  const nevek = Object.fromEntries(lines[KERDEZ].options.map((s) => [s, products[s].name.replace('Mágneskapcsoló, ', '')]))

  let valtozasok: Valtozasok = {}
  let megkerdezi = false
  let ketReszben = false
  let kesz = false
  let sorok = lines
  /** What the pack key offers: the next full pack after the number that does not fit. */
  let teli = jo

  kell(nyito, '.elo').hidden = false
  const kerdesek = kell(doboz, 'ul')
  const pontok = kell(doboz, 'p')
  const osszegzes = kell(nyito, '.osszegzes')
  const cim = kell(doboz, 'b')
  const [levelFelett, ellenorzesFelett] = [...nyito.querySelectorAll<HTMLElement>('.lepes')]
  const mondat = [levelFelett.textContent, ellenorzesFelett.textContent]
  const gomb = document.createElement('button')
  gomb.type = 'button'
  kell(doboz, 'a.fo').replaceWith(gomb)
  const valasz = document.createElement('div')
  valasz.className = 'valasz'
  valasz.hidden = true
  valasz.setAttribute('role', 'region')
  valasz.setAttribute('aria-label', 'A válasz tervezete')
  kerdesek.after(valasz)

  // The controls. In one column they move into the checks, so what changes is next to what changed it.
  const kezelok = new Map<number, HTMLElement>()
  for (const [k, li] of [...kerdesek.children].entries()) {
    const i = nyitott[k]
    const sor = lines[i]
    const k2 = document.createElement('div')
    k2.className = 'kezelo'
    if (i === KERDEZ) {
      k2.append(html(`<button type="button" class="nyomo" data-kerdez aria-pressed="false">Mehet</button><select id="termek" autocomplete="off" aria-label="Vagy válassz terméket: ${sor.what}"><option value="">én választok</option>${sor.options.map((s) => `<option value="${s}">${nevek[s]}</option>`).join('')}</select>`))
    } else if (i === KESZLET) {
      const { stock } = products[sor.sku!]
      k2.append(html(`<button type="button" class="nyomo" data-reszben aria-pressed="false">${stock} most, ${sor.quantity! - stock} később</button><button type="button" class="nyomo" data-csak aria-pressed="false">csak ${stock}</button>`))
    } else {
      k2.append(html(`${lepteto(`db-${i}`, `Mennyiség, ${sor.what}`, count(sor.quantity!, 'hu'), 'numeric', 4)}<button type="button" class="nyomo" data-jo aria-pressed="false">legyen ${jo}</button>`))
    }
    k2.prepend(html(`<span class="mit">${kell(li, 'em').textContent}</span>`))
    kezelok.set(i, k2)
    li.append(k2)
  }
  nyito.querySelectorAll<HTMLInputElement>('[id^=db-]').forEach(kijeloli)
  const elhelyez = (): void => {
    for (const [i, k] of kezelok) (OSZLOP.matches ? sora(i) : kerdesek.children[nyitott.indexOf(i)]).append(k)
    nyito.classList.toggle('oszlop', OSZLOP.matches)
  }

  /** The two deliveries are this page's own decision, so this page writes them into the reply. The other reasons come from draft(). */
  function reszek(i: number): string {
    const { stock, lead_days: nap } = products[sorok[i].sku!]
    return `Ebből ${stock} db készleten van, a többi ${lines[i].quantity! - stock} db ${nap} munkanap.`
  }
  function level(): DocumentFragment {
    const ketto = ketReszben ? `- ${products[sorok[KESZLET].sku!].name} (` : null
    // The finding is a note for the clerk; the customer gets a request.
    const levelbe = sorok.map((s, i) => (i === KERDEZ && s.status === 'ask' ? { ...s, findings: [{ rule: 'ambiguous', text: 'Kérjük, írja meg a pólusszámot és a tekercsfeszültséget.' }] } : s))
    const szoveg = draft(levelbe, products, discount, 'hu').split('\n\n')
    const ki = document.createDocumentFragment()
    for (const bekezdes of szoveg) {
      const p = document.createElement('p')
      for (const r of bekezdes.split('\n')) {
        // An offered line ends with its price; what follows is why it differs from the request.
        const [ajanlat, miert] = ketto && r.startsWith(ketto) ? [`${r}.`, reszek(KESZLET)] : r.startsWith('- ') ? r.split(/(?<=Ft\.) /) : [r]
        const sor = document.createElement('span')
        sor.textContent = miert ? `${ajanlat} ` : r
        if (miert) sor.append(Object.assign(document.createElement('mark'), { textContent: miert }))
        p.append(sor)
      }
      ki.append(p)
    }
    return ki
  }

  const elfogyott = (i: number): boolean => Boolean(valtozasok[i]?.sku) && products[valtozasok[i].sku!].stock === 0
  const rendezett = (i: number): boolean => sorok[i].status === 'ok' || (i === KERDEZ && megkerdezi)
  const var_ = (): number => nyitott.filter((i) => !rendezett(i)).length

  function rajzol(): void {
    sorok = edit(lines, valtozasok, products, discount, 'hu')
    if (ketReszben) {
      const s = sorok[KESZLET]
      Object.assign(s, { status: 'ok', findings: [], net: netPrice(products[s.sku!].price, s.quantity!, discount) })
    }
    const kert = sorok[CSOMAG].quantity
    if (kert && kert % pack) teli = Math.ceil(kert / pack) * pack
    kell(nyito, '[data-jo]').textContent = `legyen ${teli}`
    for (const [minta, be] of [['[data-kerdez]', megkerdezi], ['[data-reszben]', ketReszben], ['[data-csak]', KESZLET in valtozasok], ['[data-jo]', valtozasok[CSOMAG]?.quantity === teli]] as const) {
      kell(nyito, minta).setAttribute('aria-pressed', String(be))
    }
    for (const i of nyitott) {
      const t = sora(i)
      const s = sorok[i]
      const rendben = rendezett(i)
      const allt = t.classList.contains('all')
      t.className = `tetel ${rendben ? 'rendben dontott' : 'all'}`
      kell(t, 'b').textContent = lines[i].what.replace(' A,', ' A,')
      kell(t, 'i').textContent = s.status === 'ok' ? 'Te döntötted el' : rendben ? 'Kérdés a vevőnek' : elfogyott(i) ? 'Nincs készleten' : i === KERDEZ && s.status === 'ask' ? 'Vissza kell kérdezni' : 'Megállt'
      kell(t, 'span').textContent = s.net !== null
        ? `${i === KERDEZ ? `${nevek[s.sku!]}: ` : ''}${s.quantity === lines[i].quantity ? '' : `${count(lines[i].quantity!, 'hu')} helyett `}${count(s.quantity!, 'hu')} ${s.unit}${i === KESZLET && ketReszben ? ' két részben' : ''}, nettó ${money(s.net, 'hu')}`
        : elfogyott(i) ? `Ebből 0 db van, ${products[s.sku!].lead_days} munkanap alatt jön.`
        : s.quantity ? s.findings.map((f) => f.text).join(' ') : 'Ide darabszám kell, például 75.'
      if (allt === rendben) void mozdul(kell(t, 'i'), [{ opacity: 0, transform: 'translateX(-6px)' }, { opacity: 1, transform: 'none' }], 240, { easing: 'ease-out' })
      kerdesek.children[nyitott.indexOf(i)].classList.toggle('rendezett', rendben)
    }
    const n = var_()
    doboz.classList.toggle('mehet', n === 0)
    cim.textContent = kesz ? 'Kész a válasz erre a levélre' : 'Te döntesz'
    osszegzes.hidden = !kesz
    pontok.textContent = kesz ? '' : n ? `${n} pont vár rád` : `Mind a ${nyitott.length} megvan`
    // The sentence over the three parts ends with the approval: then each names what stands under it.
    levelFelett.textContent = kesz ? 'A vevő levele' : mondat[0]
    ellenorzesFelett.textContent = kesz ? 'Az ellenőrzés' : mondat[1]
    gomb.className = kesz ? 'nyomo' : 'gomb fo'
    gomb.textContent = kesz ? 'Újrakezdem' : n ? `Még ${n} döntés` : 'Jóváhagyom a választ'
    nyito.classList.toggle('kesz', kesz)
    kerdesek.hidden = kesz
    valasz.hidden = !kesz
  }

  function dontott(i: number, gombbal = false): void {
    // A change after the approval opens the decision again: the reply on the page is never out of date.
    if (kesz) { kesz = false; meretez(false) }
    const elotte = var_()
    // The check keeps its height when its text gets shorter: nothing slides away under the finger.
    const sor = sora(i)
    if (!kesz) sor.style.minHeight = `${sor.getBoundingClientRect().height}px`
    rajzol()
    hir.textContent = `${sorok[i].what}: ${kell(sora(i), 'i').textContent}. ${kell(sora(i), 'span').textContent}`
    // The last one is settled: the main step may be under the edge of the screen. Not while a number is being typed.
    if (gombbal && elotte && !var_()) lathatora(gomb, 28)
    const r = sor.getBoundingClientRect()
    const o = nyito.getBoundingClientRect()
    valtozott(var_() < elotte ? { x: r.right - o.left, y: r.top + r.height / 2 - o.top } : undefined)
  }

  nyito.addEventListener('input', (e) => {
    const mezo = e.target as HTMLInputElement | HTMLSelectElement
    if (mezo.id === 'termek') {
      if (mezo.value) valtozasok[KERDEZ] = { sku: mezo.value }
      else delete valtozasok[KERDEZ]
      megkerdezi = false
      return dontott(KERDEZ, true)
    }
    if (!mezo.id.startsWith('db-')) return
    const i = Number(mezo.id.slice(3))
    // A quantity is a whole number: anything else is asked for again.
    const be = szamBe(mezo.value)
    const n = be && be % 1 ? null : be
    if (n === lines[i].quantity) delete valtozasok[i]
    else valtozasok[i] = { quantity: n }
    dontott(i, !(e as InputEvent).inputType)
  })

  nyito.addEventListener('click', (e) => {
    const g = (e.target as Element).closest('button')
    if (!g) return
    if (g === gomb) return kesz ? atmenet(ujra) : jovahagy()
    if (g.matches('[data-kerdez]')) {
      delete valtozasok[KERDEZ]
      kell<HTMLSelectElement>(nyito, '#termek').value = ''
      megkerdezi = true
      return dontott(KERDEZ, true)
    }
    if (g.matches('[data-reszben], [data-csak]')) {
      ketReszben = g.matches('[data-reszben]')
      if (ketReszben) delete valtozasok[KESZLET]
      else valtozasok[KESZLET] = { quantity: products[lines[KESZLET].sku!].stock }
      return dontott(KESZLET, true)
    }
    const mezo = g.closest('.kezelo')?.querySelector('input')
    if (!mezo) return
    const most = szamBe(mezo.value) ?? 0
    // The keys step from pack to pack; any other number can still be typed.
    const lepett = Number(g.dataset.lep) > 0 ? Math.floor(most / pack) + 1 : Math.max(1, Math.ceil(most / pack) - 1)
    mezo.value = count('jo' in g.dataset ? teli : lepett * pack, 'hu')
    mezo.dispatchEvent(new Event('input', { bubbles: true }))
  })

  function jovahagy(): void {
    const elso = nyitott.find((i) => !rendezett(i))
    if (elso !== undefined) {
      const k = kezelok.get(elso)!
      kell(k, '.nyomo').focus()
      k.classList.add('itt')
      setTimeout(() => k.classList.remove('itt'), 1200)
      return
    }
    atmenet(() => {
      kesz = true
      // The reply is longer than the questions were: it scrolls inside, the sheets keep their height.
      meretez(!OSZLOP.matches)
      valasz.replaceChildren(level())
      rajzol()
      osszegzes.textContent = `${run.seconds} másodperc gépi munka és a\u00a0te három döntésed.`
      hir.textContent = `Kész a válasz tervezete. ${osszegzes.textContent}`
      // Only a reply that has to be scrolled is a stop for the Tab key.
      valasz.tabIndex = valasz.scrollHeight > valasz.clientHeight ? 0 : -1
      const r = doboz.getBoundingClientRect()
      const o = nyito.getBoundingClientRect()
      valtozott({ x: r.left - o.left + r.width / 2, y: r.top - o.top + 40 })
      doboz.focus({ preventScroll: true })
      latszodjon(osszegzes, OSZLOP.matches ? 'start' : 'nearest')
    })
  }

  /** The page changes above or below what the visitor pressed: it shows the place where the example goes on. */
  function latszodjon(e: HTMLElement, block: ScrollLogicalPosition): void {
    gorgesVege()
    e.scrollIntoView({ block, behavior: 'instant' })
  }

  /** The approved box keeps its height, whatever the flex column would give it. */
  function meretez(rogzit: boolean): void {
    doboz.style.height = rogzit ? `${doboz.getBoundingClientRect().height}px` : ''
    doboz.style.flex = rogzit ? 'none' : ''
  }

  function ujra(): void {
    valtozasok = {}
    megkerdezi = ketReszben = kesz = false
    teli = jo
    meretez(false)
    kell<HTMLSelectElement>(nyito, '#termek').value = ''
    for (const m of nyito.querySelectorAll<HTMLInputElement>('[id^=db-]')) m.value = count(lines[Number(m.id.slice(3))].quantity!, 'hu')
    tetelek.forEach((t, k) => { if (!t.dataset.kerdes) t.innerHTML = eredeti[k] })
    rajzol()
    hir.textContent = 'A példa újra az elején áll.'
    valtozott()
    // In one column the first question is a screen higher than the key that was just pressed.
    latszodjon(OSZLOP.matches ? sora(nyitott[0]) : doboz, OSZLOP.matches ? 'start' : 'nearest')
    kell(kezelok.get(nyitott[0])!, '.nyomo').focus({ preventScroll: true })
  }

  OSZLOP.addEventListener('change', () => { meretez(false); elhelyez(); valtozott() })
  // The kept heights belong to one width of the window: a turned phone starts afresh. Its height changes with every scroll, that is no reason.
  let szeles = innerWidth
  addEventListener('resize', () => {
    if (innerWidth === szeles) return
    szeles = innerWidth
    for (const t of tetelek) t.style.minHeight = ''
  })
  elhelyez()
  rajzol()
}
