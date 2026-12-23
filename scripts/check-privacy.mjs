// Privacy guard for a public repository and a public site.
// Fails on: phone numbers, tel: links, Gmail addresses, document files (a CV must never be published here).
// With ELES=1 (the live build) an open owner question, "[KÉRDÉS", fails too.
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { extname, join } from 'node:path'

const ELES = process.env.ELES === '1'
const GYOKEREK = ['index.html', 'adatvedelem', 'meres', 'src', 'public', 'dist', 'README.md']
const KIHAGY = new Set(['node_modules', '.git', 'tmp', 'test-results', 'playwright-report'])
const SZOVEG = new Set(['.html', '.ts', '.js', '.mjs', '.css', '.md', '.json', '.svg', '.txt', '.xml'])
const TILTOTT_FAJL = new Set(['.pdf', '.doc', '.docx', '.odt', '.rtf'])

const szabalyok = [
  { nev: 'phone number', minta: /(?:\+36|\b06)[\s\-/]?(?:1|20|30|31|50|70)[\s\-/]?\d{3}[\s\-]?\d{3,4}\b/ },
  { nev: 'tel: link', minta: /\btel:/i },
  { nev: 'Gmail address', minta: /[\w.+-]+@(?:gmail|googlemail)\.com/i },
]
// The README documents the marker itself, so the open-question rule skips it.
if (ELES) szabalyok.push({ nev: 'open owner question', minta: /\[KÉRDÉS/, kiveve: 'README.md' })

function* fajlok(ut) {
  let st
  try { st = statSync(ut) } catch { return }
  if (st.isFile()) { yield ut; return }
  for (const nev of readdirSync(ut)) {
    if (KIHAGY.has(nev)) continue
    yield* fajlok(join(ut, nev))
  }
}

const hibak = []
for (const gyoker of GYOKEREK) {
  for (const f of fajlok(gyoker)) {
    const ext = extname(f).toLowerCase()
    if (TILTOTT_FAJL.has(ext)) { hibak.push(`${f}: document file (${ext}) must not be published`); continue }
    if (!SZOVEG.has(ext)) continue
    const sorok = readFileSync(f, 'utf8').split('\n')
    sorok.forEach((sor, i) => {
      for (const s of szabalyok) if (s.kiveve !== f && s.minta.test(sor)) hibak.push(`${f}:${i + 1}: ${s.nev}`)
    })
  }
}

if (hibak.length) {
  console.error(`check:privacy failed (${hibak.length}):\n` + hibak.map((h) => `  ${h}`).join('\n'))
  process.exit(1)
}
console.log(`check:privacy ok${ELES ? ' (live build: no open questions)' : ''}`)
