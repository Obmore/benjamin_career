// Picture proof: serves dist/ and shoots the page where a visitor sees it.
// Usage: npm run build && node scripts/kepek.mjs [outDir]   (cloud: CHROMIUM=/opt/pw-browsers/chromium)
import { preview } from 'vite'
import { chromium } from '@playwright/test'
import { mkdirSync } from 'node:fs'

const out = process.argv[2] ?? 'tmp/kepek'
mkdirSync(out, { recursive: true })
const server = await preview({ preview: { port: 4321, strictPort: true }, logLevel: 'silent' })
const url = 'http://localhost:4321/'
// The 3D world is shot through its test hook on a software renderer (SwiftShader): the look is right, the speed is not.
const browser = await chromium.launch({
  ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}),
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
})
const VILAG = process.env.VILAG !== '0'

const nezetek = [
  { nev: 'asztal-1440', viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
  { nev: 'telefon-390', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
]
for (const n of nezetek) {
  for (const mozgas of ['mozog', 'csokkentett']) {
    const ctx = await browser.newContext({ ...n, reducedMotion: mozgas === 'csokkentett' ? 'reduce' : 'no-preference' })
    if (VILAG) await ctx.addInitScript(() => { window.__vilagProba = { szoftveres: true } })
    const p = await ctx.newPage()
    await p.goto(url, { waitUntil: 'networkidle' })
    if (VILAG) await p.waitForSelector('html.vilag-be', { timeout: 30000 }).catch(() => console.log(`${n.nev}: the world did not start`))
    await p.evaluate(() => document.fonts.ready)
    await p.waitForTimeout(VILAG ? 3500 : 1200)
    await p.screenshot({ path: `${out}/${n.nev}-${mozgas}-elso.png` })
    if (mozgas === 'mozog') await p.screenshot({ path: `${out}/${n.nev}-egesz.png`, fullPage: true })
    await ctx.close()
  }
}
await browser.close()
await new Promise((r) => server.httpServer.close(r))
console.log('pictures in', out)
