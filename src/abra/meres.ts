// Case 2: the two measurements of the AI example, one dot for each line or letter in a run. The numbers are the program's columns in the table on /ajanlatkeres/#meres (e2e/abrak.spec.ts compares them).
import { html } from '../elem.ts'

/** Good ones of all; the last one has no whole to compare with, only its faults are counted. */
interface Eredmeny { jo: number; ossz: number }
interface Sor { nev: string; kuszob: string; atment: (e: Eredmeny) => boolean; ir: (e: Eredmeny) => string; ertek: [Eredmeny, Eredmeny] }
const e = (jo: number, ossz: number): Eredmeny => ({ jo, ossz })
const arany = (x: Eredmeny): string => `${x.jo}/${x.ossz}`
const SOROK: Sor[] = [
  { nev: 'Helyesen kezelt tétel', kuszob: 'legalább 90%', atment: (x) => x.jo / x.ossz >= 0.9, ir: arany, ertek: [e(126, 144), e(210, 210)] },
  { nev: 'Csapdás levél, amely emberhez került', kuszob: 'mind', atment: (x) => x.jo === x.ossz, ir: arany, ertek: [e(33, 36), e(36, 36)] },
  { nev: 'Tiszta levél, amely megállás nélkül átment', kuszob: 'legalább 80%', atment: (x) => x.jo / x.ossz >= 0.8, ir: arany, ertek: [e(12, 24), e(24, 24)] },
  { nev: 'Hiba figyelmeztetés nélkül', kuszob: 'egy sem', atment: (x) => x.jo === x.ossz, ir: (x) => String(x.ossz - x.jo), ertek: [e(0, 3), e(0, 0)] },
]
const MERESEK = ['Első mérés', 'Javítás után']

export function meres(szinpad: HTMLElement): void {
  const jok = (m: number): number => SOROK.filter((s) => s.atment(s.ertek[m])).length
  // Which ones failed is not on record for the page, only how many: the rings stand at the end.
  const pontok = (x: Eredmeny): string => Array.from({ length: x.ossz }, (_, k) => (k < x.jo ? '<i></i>' : '<i class="hiba"></i>')).join('')
  szinpad.append(html(`
    <div class="allasok">${MERESEK.map((nev, m) => `<p><span>${nev}</span><b>${jok(m)}/4</b> <span>küszöb teljesült</span></p>`).join('')}</div>
    <ul class="pontsorok">${SOROK.map((s) => `<li><p><b>${s.nev}</b><span>küszöb: ${s.kuszob}</span></p>${s.ertek.map((x, m) => `<div class="mert${s.atment(x) ? '' : ' bukott'}"><span class="hallhato">${MERESEK[m]}:</span><p><b>${s.ir(x)}</b><em>${s.atment(x) ? 'Teljesült' : 'Nem teljesült'}</em></p><div class="pontok" aria-hidden="true">${pontok(x)}</div></div>`).join('')}</li>`).join('')}</ul>`))
}
