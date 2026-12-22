// Picture proof: serves dist/ and shoots the page where a visitor sees it.
// Usage: npm run build && node scripts/kepek.mjs [outDir]   (cloud: CHROMIUM=/opt/pw-browsers/chromium)
import { preview } from 'vite'
import { chromium } from '@playwright/test'
import { mkdirSync } from 'node:fs'

const out = process.argv[2] ?? 'tmp/kepek'
mkdirSync(out, { recursive: true })
const server = await preview({ preview: { port: 4321, strictPort: true }, logLevel: 'silent' })
const url = 'http://localhost:4321/'
// The moving opening is shot through its test hook on a software renderer (SwiftShader): the look is right, the speed is not.
const browser = await chromium.launch({
  ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}),
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
})

const nezetek = [
  { nev: 'asztal-1440', viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
  { nev: 'telefon-390', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
]
for (const n of nezetek) {
  for (const mozgas of ['mozog', 'csokkentett']) {
    const ctx = await browser.newContext({ ...n, reducedMotion: mozgas === 'csokkentett' ? 'reduce' : 'no-preference' })
    await ctx.addInitScript(() => { window.__folyamProba = true })
    const p = await ctx.newPage()
    await p.goto(url, { waitUntil: 'networkidle' })
    await p.evaluate(() => document.fonts.ready)
    await p.waitForTimeout(1200)
    await p.screenshot({ path: `${out}/${n.nev}-${mozgas}-elso.png` })
    if (mozgas === 'mozog') await p.screenshot({ path: `${out}/${n.nev}-egesz.png`, fullPage: true })
    await ctx.close()
  }
}
await browser.close()
await new Promise((r) => server.httpServer.close(r))
console.log('pictures in', out)
