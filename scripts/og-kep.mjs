// Share-card picture (Open Graph / Twitter): serves dist/ and shoots the opening at 1200x630 into public/og-ai.jpg.
// It is the page's own opening, not a separate design: the same 3D picture (one still frame, reduced motion), the name and the headline.
// Only the navigation, the CV key, the sub-line, the case keys and the facts strip are hidden, and the headline is set at the page's own
// largest size (60 px, as on a wide screen), so it breaks into the same lines; no text is added.
// Usage: npm run build && node scripts/og-kep.mjs [outFile]   (cloud: CHROMIUM=/opt/pw-browsers/chromium)
// Then build again, so the new picture is in dist/. Run it only when the opening or its headline changes.
import { preview } from 'vite'
import { chromium } from '@playwright/test'

const out = process.argv[2] ?? 'public/og-ai.jpg'
const server = await preview({ preview: { port: 4323, strictPort: true }, logLevel: 'silent' })
const url = 'http://localhost:4323/'
const browser = await chromium.launch({
  ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}),
  // The 3D world is shot through its test hook on a software renderer (SwiftShader): the look is right, the speed is not.
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
})
const ctx = await browser.newContext({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1, reducedMotion: 'reduce' })
await ctx.addInitScript(() => { window.__vilagProba = { szoftveres: true } })
const p = await ctx.newPage()
// The hiding rules go in with the page itself, so the world frames its picture against the final layout from its first frame on.
const CSS = `
  .menu, .menu-gomb, .fej-gomb, .alcim, .gombok, .meresor, .ugras { display: none !important }
  .ernyo { inset: 0 !important }
  h1 { font-size: 60px !important }
`
await p.route(url, async (route) => {
  const r = await route.fetch()
  await route.fulfill({ response: r, body: (await r.text()).replace('</head>', `<style>${CSS}</style></head>`) })
})
await p.goto(url, { waitUntil: 'networkidle' })
await p.waitForSelector('html.vilag-be', { timeout: 60000 })
await p.evaluate(() => document.fonts.ready)
await p.waitForTimeout(1500)
await p.screenshot({ path: out, type: 'jpeg', quality: 86 })
await browser.close()
await new Promise((r) => server.httpServer.close(r))
console.log('share card in', out)
