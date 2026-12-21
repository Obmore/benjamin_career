import { defineConfig, type Plugin } from 'vite'

/**
 * Where the build goes. ELES=1 is the live site on ottbenjamin.hu (indexed; check:privacy then refuses any open owner question).
 * Anything else is the preview on career.ottbenjamin.hu: search engines are kept out (a robots meta tag and robots.txt).
 */
const ELES = process.env.ELES === '1'
const HOST = ELES ? 'ottbenjamin.hu' : 'career.ottbenjamin.hu'

function cel(): Plugin {
  return {
    name: 'cel',
    transformIndexHtml(html) {
      return ELES ? html : html.replace('<meta charset="utf-8" />', '<meta charset="utf-8" />\n    <meta name="robots" content="noindex, nofollow" />')
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'CNAME', source: `${HOST}\n` })
      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: ELES ? 'User-agent: *\nAllow: /\n' : 'User-agent: *\nDisallow: /\n' })
    },
  }
}

/**
 * ottbenjamin.hu used to be the service site, which moved to ev.ottbenjamin.hu. GitHub Pages cannot send a 301, and an unknown
 * path gets a 404 status (public/404.html forwards those by script, but link checkers, mail filters and crawlers see the 404).
 * So each address the old site published (its sitemap and its live demos, 2026-12-21) gets a real page: it answers 200 and forwards to the same
 * path on ev. The script keeps the query string and the hash; with no script a meta refresh forwards instead.
 * e2e/regi-cimek.spec.ts holds the same list: change both together.
 */
const EV = 'https://ev.ottbenjamin.hu'
const REGI_CIMEK = [
  'munkaim', 'megrendeles', 'cra-elozures', 'adatkezeles', 'impresszum', 'aszf',
  'en', 'en/works', 'en/packages', 'en/imprint',
  // The four live demos: not in the sitemap, but linked from the pages and mailed or shared as links.
  'demos/lapszabaszat', 'demos/adatgyujto', 'demos/kezikonyv', 'demos/termekoldal-ellenorzo',
]

function atiranyitoOldal(ut: string, angol: boolean): string {
  const cel = `${EV}${ut}`
  const szoveg = angol
    ? { lang: 'en', cim: 'This page has moved · Ott Benjámin', mondat: 'This page has moved to', tovabb: 'Continue' }
    : { lang: 'hu', cim: 'Átköltözött oldal · Ott Benjámin', mondat: 'Ez az oldal átköltözött:', tovabb: 'Tovább' }
  return `<!doctype html>
<html lang="${szoveg.lang}">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${szoveg.cim}</title>
    <link rel="canonical" href="${cel}" />
    <script>location.replace(${JSON.stringify(cel)} + location.search + location.hash)</script>
    <noscript><meta http-equiv="refresh" content="0; url=${cel}" /></noscript>
    <style>
      body { margin: 0; min-height: 100vh; display: grid; place-content: center; gap: 18px; padding: 24px; background: #120d08; color: #f3e9d8; font: 400 17px/1.55 system-ui, sans-serif; }
      p { margin: 0; }
      a { color: inherit; }
    </style>
  </head>
  <body>
    <p>${szoveg.mondat} <a href="${cel}">ev.ottbenjamin.hu${ut}</a></p>
    <p><a href="${cel}">${szoveg.tovabb}</a></p>
  </body>
</html>
`
}

function atiranyitok(): Plugin {
  return {
    name: 'atiranyitok',
    generateBundle() {
      for (const ut of REGI_CIMEK) {
        const angol = ut === 'en' || ut.startsWith('en/')
        this.emitFile({ type: 'asset', fileName: `${ut}/index.html`, source: atiranyitoOldal(`/${ut}/`, angol) })
      }
    },
  }
}

export default defineConfig({
  build: { target: 'es2022', cssCodeSplit: false },
  plugins: [cel(), atiranyitok()],
})
