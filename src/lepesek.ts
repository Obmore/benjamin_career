// What the visit counter counts. The page (src/meres.ts) and the counter (meres/worker.ts) read the same lists.

/** The page's parts in reading order: the id of the element, and the name the statistics show. */
export const LEPESEK = [
  ['nyito', 'Nyitó'],
  ['munka', 'Példa a nyitóban'],
  ['eset-01', '1. eset: AI-asszisztens'],
  ['eset-02', '2. eset: ajánlat'],
  ['eset-03', '3. eset: AI-agentek'],
  ['eset-04', '4. eset: QKD mérőpad'],
  ['eset-05', '5. eset: kvantumcsatorna'],
  ['palya', 'Pálya'],
  ['igy-dolgozom', 'Így dolgozom'],
  ['kapcsolat', 'Kapcsolat'],
] as const

/** The clicks, by the link's selector. `tovabb`: it leads off the page, so a visitor who leaves after it did not drop out. */
export const KATTINTASOK = [
  { nev: 'cv-gomb', cimke: 'CV-t kérek (fő gomb)', minta: 'a[data-cv][href^="#"]', tovabb: false },
  { nev: 'level', cimke: 'Levélírás a cv@ címre', minta: 'a[href^="mailto:"]', tovabb: true },
  { nev: 'ai-pelda', cimke: 'AI-példa megnyitása', minta: 'a[href^="/ajanlatkeres/"]', tovabb: true },
  { nev: 'linkedin', cimke: 'LinkedIn', minta: 'a[href*="linkedin.com/"]', tovabb: true },
  { nev: 'github', cimke: 'GitHub', minta: 'a[href*="github.com/"]', tovabb: true },
] as const

/**
 * Every message the counter accepts: "nyitas" (the page was opened), "latta-<part>", "katt-<click>", "ki-<part>" (left without an
 * onward click, this was the last part seen; "ki-semmi": left within a second). "vissza-<part>" takes a "ki-" back when the tab is looked at again.
 */
export const KI_HELYEK: readonly string[] = ['semmi', ...LEPESEK.map(([id]) => id)]
export const UZENETEK: ReadonlySet<string> = new Set([
  'nyitas',
  ...LEPESEK.map(([id]) => `latta-${id}`),
  ...KATTINTASOK.map((k) => `katt-${k.nev}`),
  ...KI_HELYEK.flatMap((id) => [`ki-${id}`, `vissza-${id}`]),
])
