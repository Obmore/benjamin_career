// The counter against a real SQLite table: what it adds, what it refuses, and who can read it.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { DatabaseSync, type SQLInputValue } from 'node:sqlite'
import { test } from 'node:test'
import worker, { type Env } from './worker.ts'

const OLDAL = 'https://ottbenjamin.hu'
const GEP = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/143.0 Safari/537.36'
const TELEFON = 'Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1'

function kornyezet(): { env: Env; sorok: () => unknown[] } {
  const db = new DatabaseSync(':memory:')
  db.exec(readFileSync(new URL('./tabla.sql', import.meta.url), 'utf8'))
  const utasitas = (sql: string, ertekek: SQLInputValue[] = []): ReturnType<Env['DB']['prepare']> => ({
    bind: (...e) => utasitas(sql, e as SQLInputValue[]),
    run: async () => db.prepare(sql).run(...ertekek),
    all: async <T>() => ({ results: db.prepare(sql).all(...ertekek) as T[] }),
  })
  return {
    env: { DB: { prepare: (sql) => utasitas(sql) }, OLDAL, KIMUTATAS_JELSZO: 'próba jelszó' },
    sorok: () => db.prepare('SELECT eszkoz, mi, db FROM szamlalo ORDER BY eszkoz, mi').all().map((s) => Object.values(s)),
  }
}
const kuld = (env: Env, body: string, fejek: Record<string, string> = {}): Promise<Response> =>
  worker.fetch(new Request('https://szamlalo.example/', { method: 'POST', body, headers: { origin: OLDAL, 'user-agent': GEP, ...fejek } }), env)
const kerd = (env: Env, ut: string, jelszo?: string): Promise<Response> =>
  worker.fetch(new Request(`https://szamlalo.example${ut}`, { headers: jelszo ? { authorization: `Basic ${Buffer.from(`en:${jelszo}`).toString('base64')}` } : {} }), env)

test('adds one to the day\'s sum, phone and computer apart, and keeps nothing else', async () => {
  const { env, sorok } = kornyezet()
  assert.equal((await kuld(env, 'nyitas')).status, 204)
  await kuld(env, 'nyitas')
  await kuld(env, 'nyitas', { 'user-agent': TELEFON })
  assert.deepEqual(sorok(), [['gép', 'nyitas', 2], ['telefon', 'nyitas', 1]])
})

test('coming back takes the leaving back, never below zero', async () => {
  const { env, sorok } = kornyezet()
  for (const m of ['ki-palya', 'ki-palya', 'vissza-palya', 'vissza-eset-01', 'vissza-eset-01']) await kuld(env, m)
  assert.deepEqual(sorok(), [['gép', 'ki-eset-01', 0], ['gép', 'ki-palya', 1]])
})

test('counts only known words, from the site, from people who allow it', async () => {
  const { env, sorok } = kornyezet()
  assert.equal((await kuld(env, 'latta-barmi')).status, 400)
  assert.equal((await kuld(env, 'x'.repeat(5000))).status, 400)
  assert.equal((await kuld(env, 'nyitas', { origin: 'https://mashol.example' })).status, 403)
  await kuld(env, 'nyitas', { dnt: '1' })
  await kuld(env, 'nyitas', { 'sec-gpc': '1' })
  await kuld(env, 'nyitas', { 'user-agent': 'Mozilla/5.0 (compatible; Googlebot/2.1)' })
  assert.deepEqual(sorok(), [])
})

test('the statistics need the password, and without one set nobody gets in', async () => {
  const { env } = kornyezet()
  assert.equal((await kerd(env, '/kimutatas')).status, 401)
  assert.equal((await kerd(env, '/kimutatas', 'rossz')).status, 401)
  assert.equal((await kerd({ ...env, KIMUTATAS_JELSZO: undefined }, '/kimutatas', 'undefined')).status, 401)
  assert.equal((await kerd(env, '/kimutatas', 'próba jelszó')).status, 200)
})

test('the statistics show reach, the place of leaving and the clicks, for the chosen device', async () => {
  const { env } = kornyezet()
  for (let i = 0; i < 4; i++) await kuld(env, 'nyitas')
  for (const m of ['latta-nyito', 'latta-nyito', 'ki-nyito', 'katt-ai-pelda']) await kuld(env, m)
  await kuld(env, 'nyitas', { 'user-agent': TELEFON })
  const html = await (await kerd(env, `/kimutatas?eszkoz=${encodeURIComponent('gép')}&tol="><script>`, 'próba jelszó')).text()
  assert.match(html, /Megnyitotta<\/th>.*\n<td>4<\/td><td>100%/)
  assert.match(html, /Nyitó<\/th>.*\n<td>2<\/td><td>50%<\/td><td class="itt">1 ◀/)
  assert.match(html, /AI-példa megnyitása<\/th><td>1<\/td><td>25%/)
  assert.doesNotMatch(html, /<script/)
})
