// The visit counter: a Cloudflare Worker with one table of daily sums (meres/tabla.sql).
// POST /            one word from src/lepesek.ts adds one to today's sum. Nothing about the sender is stored or logged.
// GET  /kimutatas   the owner's statistics, behind a password (the KIMUTATAS_JELSZO secret; the user name does not matter).
import { KATTINTASOK, KI_HELYEK, LEPESEK, UZENETEK } from '../src/lepesek.ts'

interface Utasitas {
  bind(...ertekek: unknown[]): Utasitas
  run(): Promise<unknown>
  all<T>(): Promise<{ results: T[] }>
}
export interface Env {
  DB: { prepare(sql: string): Utasitas }
  /** The one site that may count here. */
  OLDAL: string
  KIMUTATAS_JELSZO?: string
}

const ROBOT = /bot|crawl|spider|slurp|headless|lighthouse|preview|facebookexternalhit|curl|wget|python/i

const budapestiNap = (d: Date): string => d.toLocaleDateString('sv-SE', { timeZone: 'Europe/Budapest' })

export default {
  async fetch(keres: Request, env: Env): Promise<Response> {
    const { pathname } = new URL(keres.url)
    if (pathname === '/' && keres.method === 'POST') return szamol(keres, env)
    if (pathname === '/kimutatas' && keres.method === 'GET') return kimutatas(keres, env)
    return new Response(null, { status: 404 })
  },
}

async function szamol(keres: Request, env: Env): Promise<Response> {
  const fej = keres.headers
  if (fej.get('origin') !== env.OLDAL) return new Response(null, { status: 403 })
  const valasz = new Response(null, { status: 204, headers: { 'access-control-allow-origin': env.OLDAL } })
  // The browser's own headers decide these two; neither is kept. Phone or computer is all that is written down.
  const bongeszo = fej.get('user-agent') ?? ''
  if (ROBOT.test(bongeszo) || fej.get('dnt') === '1' || fej.get('sec-gpc') === '1') return valasz
  if (Number(fej.get('content-length') ?? 0) > 40) return new Response(null, { status: 400 })
  const uzenet = await keres.text()
  if (!UZENETEK.has(uzenet)) return new Response(null, { status: 400 })
  const eszkoz = fej.get('sec-ch-ua-mobile') === '?1' || /Mobi|Android/i.test(bongeszo) ? 'telefon' : 'gép'
  const vissza = uzenet.startsWith('vissza-')
  const mi = vissza ? uzenet.replace('vissza-', 'ki-') : uzenet
  await env.DB.prepare(
    `INSERT INTO szamlalo (nap, eszkoz, mi, db) VALUES (?1, ?2, ?3, ?4)
     ON CONFLICT (nap, eszkoz, mi) DO UPDATE SET db = max(0, db + ?5)`,
  ).bind(budapestiNap(new Date()), eszkoz, mi, vissza ? 0 : 1, vissza ? -1 : 1).run()
  return valasz
}

async function belephet(keres: Request, jelszo: string | undefined): Promise<boolean> {
  const [mod, kod] = (keres.headers.get('authorization') ?? '').split(' ')
  if (!jelszo || mod !== 'Basic' || !kod) return false
  let kapott: string
  try {
    kapott = new TextDecoder().decode(Uint8Array.from(atob(kod), (b) => b.charCodeAt(0)))
  } catch {
    return false
  }
  const lenyomat = async (s: string): Promise<string> =>
    new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))).join()
  return (await lenyomat(kapott.slice(kapott.indexOf(':') + 1))) === (await lenyomat(jelszo))
}

const NAP = /^\d{4}-\d\d-\d\d$/

async function kimutatas(keres: Request, env: Env): Promise<Response> {
  if (!(await belephet(keres, env.KIMUTATAS_JELSZO))) {
    return new Response('Jelszó kell.', { status: 401, headers: { 'www-authenticate': 'Basic realm="kimutatas", charset="UTF-8"', 'content-type': 'text/plain; charset=utf-8' } })
  }
  const q = new URL(keres.url).searchParams
  const datum = (nev: string, alap: string): string => (NAP.test(q.get(nev) ?? '') ? q.get(nev)! : alap)
  const ig = datum('ig', budapestiNap(new Date()))
  const tol = datum('tol', budapestiNap(new Date(Date.now() - 29 * 864e5)))
  const eszkoz = ['telefon', 'gép'].find((e) => e === q.get('eszkoz')) ?? ''
  const { results } = await env.DB.prepare(
    `SELECT mi, sum(db) AS db FROM szamlalo WHERE nap BETWEEN ?1 AND ?2 AND (?3 = '' OR eszkoz = ?3) GROUP BY mi`,
  ).bind(tol, ig, eszkoz).all<{ mi: string; db: number }>()
  return new Response(oldal(new Map(results.map((s) => [s.mi, s.db])), tol, ig, eszkoz), {
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'no-store',
      'x-robots-tag': 'noindex',
      'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'",
    },
  })
}

function oldal(db: Map<string, number>, tol: string, ig: string, eszkoz: string): string {
  const n = (mi: string): number => db.get(mi) ?? 0
  const nyitas = n('nyitas')
  const arany = (x: number): string => (nyitas ? `${Math.round((100 * x) / nyitas)}%` : '')
  const nevek = new Map<string, string>([['semmi', 'Egy másodpercen belül'], ...LEPESEK])
  const kiesok = KI_HELYEK.map((id) => n(`ki-${id}`))
  const legtobb = Math.max(...kiesok)
  const sorok = KI_HELYEK.map((id, i) => {
    const latta = id === 'semmi' ? nyitas : n(`latta-${id}`)
    const cimke = id === 'semmi' ? 'Megnyitotta' : nevek.get(id)
    const itt = kiesok[i] === legtobb && legtobb > 0
    return `<tr><th scope="row">${cimke}</th><td class="sav"><i style="width:${nyitas ? Math.min(100, (100 * latta) / nyitas) : 0}%"></i></td>
<td>${latta}</td><td>${arany(latta)}</td><td${itt ? ' class="itt"' : ''}>${kiesok[i]}${itt ? ' ◀ itt a legtöbb' : ''}</td></tr>`
  }).join('\n')
  const kattok = KATTINTASOK.map((k) => `<tr><th scope="row">${k.cimke}</th><td>${n(`katt-${k.nev}`)}</td><td>${arany(n(`katt-${k.nev}`))}</td></tr>`).join('\n')
  // Half of the 95% interval at 50%, the widest case.
  const hiba = nyitas ? Math.round(98 / Math.sqrt(nyitas)) : 0
  const megjegyzes = nyitas === 0
    ? 'Ebben az időszakban nincs adat.'
    : `${nyitas} megnyitásnál egy arány nagyjából ±${hiba} százalékpontot tévedhet.${nyitas < 100 ? ' Ez még kevés: csak a nagyon nagy különbség jelent valamit.' : ''}`
  return `<!doctype html>
<html lang="hu"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Kimutatás · ottbenjamin.hu</title>
<style>
body { max-width: 860px; margin: 0 auto; padding: 32px 20px 64px; background: #fff; color: #0b1533; font: 400 16px/1.5 system-ui, sans-serif; }
h1 { margin: 0 0 20px; font-size: 28px; font-weight: 600; } h2 { margin: 40px 0 8px; font-size: 19px; }
p { margin: 12px 0; color: #4c5a85; }
form { display: flex; flex-wrap: wrap; gap: 12px 16px; align-items: end; }
label { display: grid; gap: 4px; font-size: 14px; color: #4c5a85; }
input, select, button { min-height: 40px; padding: 0 10px; border: 1px solid #8a97bd; border-radius: 4px; background: #fff; color: inherit; font: inherit; }
button { border: 0; padding: 0 18px; background: #0a2fbf; color: #fff; }
.gorgo { overflow-x: auto; }
table { width: 100%; border-collapse: collapse; font-variant-numeric: tabular-nums; }
th, td { padding: 7px 12px 7px 0; border-bottom: 1px solid #cdd7f5; text-align: right; white-space: nowrap; }
th:first-child { text-align: left; font-weight: 400; } thead th { font-size: 14px; color: #4c5a85; }
.sav { width: 40%; min-width: 90px; } .sav i { display: block; height: 14px; border-radius: 0 4px 4px 0; background: #0a2fbf; }
.itt { font-weight: 600; }
@media (max-width: 600px) { .sav, thead td { display: none; } th, td { white-space: normal; } }
</style></head><body>
<h1>Meddig jutnak el a látogatók</h1>
<form>
<label>Ettől<input type="date" name="tol" value="${tol}"></label>
<label>Eddig<input type="date" name="ig" value="${ig}"></label>
<label>Eszköz<select name="eszkoz">${[['', 'mind'], ['gép', 'gép'], ['telefon', 'telefon']].map(([e, c]) => `<option value="${e}"${e === eszkoz ? ' selected' : ''}>${c}</option>`).join('')}</select></label>
<button>Mutasd</button>
</form>
<p>${megjegyzes}</p>
<h2>Szakaszok</h2>
<div class="gorgo"><table><thead><tr><th scope="col">Szakasz</th><td></td><th scope="col">látta</th><th scope="col">arány</th><th scope="col">innen ment el</th></tr></thead><tbody>
${sorok}
</tbody></table></div>
<p>Látta: legalább egy másodpercig a képernyőn volt. Innen ment el: ezt látta utoljára, és kattintás nélkül hagyta ott az oldalt. A menüből ugrani is lehet, ezért egy későbbi szakasz száma nagyobb is lehet az előzőnél.</p>
<h2>Kattintások</h2>
<div class="gorgo"><table><thead><tr><th scope="col">Hova</th><th scope="col">kattintott</th><th scope="col">arány</th></tr></thead><tbody>
${kattok}
</tbody></table></div>
<p>Megnyitásokat számol, nem embereket: aki kétszer jön, kétszer látszik.</p>
</body></html>
`
}
