// Share-card picture (Open Graph / Twitter): serves dist/ and shoots the opening into public/og-te-dontesz.jpg, 1200 x 630.
// It is the page's own opening, not a separate design: the still picture (reduced motion), the name, the headline and the example.
// Only the navigation, the sub-line, the keys and facts above the example and the source line are hidden; no text is added.
// Usage: npm run build && node scripts/og-kep.mjs [outFile]   (cloud: CHROMIUM=/opt/pw-browsers/chromium)
// Then build again, so the new picture is in dist/. Run it only when the opening or its headline changes.
import { preview } from 'vite'
import { chromium } from '@playwright/test'

const out = process.argv[2] ?? 'public/og-te-dontesz.jpg'
const server = await preview({ preview: { port: 4323, strictPort: true }, logLevel: 'silent' })
const url = 'http://localhost:4323/'
const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {})
// The page is laid out 1440 px wide and shot at 5/6 of its size: 1200 x 630.
const p = await browser.newPage({ viewport: { width: 1440, height: 756 }, deviceScaleFactor: 1200 / 1440, reducedMotion: 'reduce', bypassCSP: true })
// The hiding rules go in with the page itself, so the picture is measured on the final layout.
const CSS = `
  .menu, .fej-gomb, .alcim, .tenyek, .forras, .ugras { display: none !important }
  .nyito-szoveg .gombok { visibility: hidden; height: 60px }
  .munka { padding-top: 44px !important }
  .nyito { min-height: 700px }
  .nyito h1 { font-size: 84px !important; white-space: normal }
  .nyito h1 br { display: inline !important }
`
await p.route(url, async (route) => {
  const r = await route.fetch()
  await route.fulfill({ response: r, body: (await r.text()).replace('</head>', `<style>${CSS}</style></head>`) })
})
await p.goto(url, { waitUntil: 'networkidle' })
await p.evaluate(() => document.fonts.ready)
await p.waitForTimeout(500)
await p.screenshot({ path: out, type: 'jpeg', quality: 86 })
await browser.close()
await new Promise((r) => server.httpServer.close(r))
console.log('share card in', out)
