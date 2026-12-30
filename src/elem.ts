/** The page's own text goes in as markup; nothing a visitor types ever does. */
export function html(s: string): DocumentFragment {
  const t = document.createElement('template')
  t.innerHTML = s
  return t.content
}
export function kell<T extends Element = HTMLElement>(szulo: ParentNode, minta: string): T {
  const e = szulo.querySelector<T>(minta)
  if (!e) throw new Error(`missing element: ${minta}`)
  return e
}
/** "2,5" and "2.5" are the same number, "1 000" and "1.000" are a thousand; anything else is none. */
export function szamBe(s: string): number | null {
  const n = s.trim().replace(/^\d{1,3}(?:[\s.]\d{3})+(?=,|$)/, (e) => e.replace(/[\s.]/g, ''))
  return /^\d+([.,]\d+)?$/.test(n) ? Number(n.replace(',', '.')) : null
}
/** Kept, because making a formatter costs more than using it, and the slider writes numbers in every frame. */
const IRO = [0, 1].map((t) => new Intl.NumberFormat('hu-HU', { minimumFractionDigits: t, maximumFractionDigits: t }))
export const szamKi = (n: number, tizedes: 0 | 1 = 0): string => IRO[tizedes].format(n)
/** A rising or falling key pair around a number, the same on every picture. */
export const lepteto = (id: string, nev: string, ertek: string, mod: 'numeric' | 'decimal'): string =>
  `<span class="lepteto"><button type="button" data-lep="-1" aria-label="${nev}: kevesebb"></button><input id="${id}" type="text" inputmode="${mod}" maxlength="6" autocomplete="off" aria-label="${nev}" value="${ertek}" /><button type="button" data-lep="1" aria-label="${nev}: több"></button></span>`
