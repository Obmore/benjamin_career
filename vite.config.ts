import { readFileSync } from 'node:fs'
import { defineConfig, type Plugin } from 'vite'

/**
 * Where the build goes. ELES=1 is the live site on ottbenjamin.hu (indexed; check:privacy then refuses any open owner question).
 * Anything else is the preview on career.ottbenjamin.hu: search engines are kept out (a robots meta tag and robots.txt).
 */
const ELES = process.env.ELES === '1'
const HOST = ELES ? 'ottbenjamin.hu' : 'career.ottbenjamin.hu'

/**
 * The real pages of the site, for sitemap.xml (live build only). Not the forwarding pages of the old service site (REGI_CIMEK below)
 * and not 404.html or the privacy page (noindex): a sitemap lists the addresses that should be indexed here. A new page goes in this list and into e2e/seo.spec.ts.
 */
const OLDALAK = ['/', '/ajanlatkeres/', '/ajanlatkeres/en/']

/**
 * The visit counter's address (meres/worker.ts). Empty: the page counts nothing. The preview build sends to its own /meres,
 * where nobody answers: the tests listen there (e2e/meres.spec.ts). MERES_CIM overrides it for a local run against `wrangler dev`.
 */
const MERES_CIM = process.env.MERES_CIM ?? (ELES ? 'https://oldalmeres.pages.dev/' : '/meres')

function sitemap(): string {
  const cimek = OLDALAK.map((ut) => `  <url><loc>https://${HOST}${ut}</loc></url>`).join('\n')
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${cimek}\n</urlset>\n`
}

function cel(): Plugin {
  return {
    name: 'cel',
    transformIndexHtml(html) {
      return ELES ? html : html.replace('<meta charset="utf-8" />', '<meta charset="utf-8" />\n    <meta name="robots" content="noindex, nofollow" />')
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'CNAME', source: `${HOST}\n` })
      this.emitFile({
        type: 'asset',
        fileName: 'robots.txt',
        source: ELES ? `User-agent: *\nAllow: /\n\nSitemap: https://${HOST}/sitemap.xml\n` : 'User-agent: *\nDisallow: /\n',
      })
      if (ELES) this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: sitemap() })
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
const APEX = 'https://ottbenjamin.hu/'
const REGI_CIMEK = [
  'munkaim', 'megrendeles', 'cra-elozures', 'adatkezeles', 'impresszum', 'aszf',
  'en', 'en/works', 'en/packages', 'en/imprint',
  // The four live demos: not in the sitemap, but linked from the pages and mailed or shared as links.
  'demos/lapszabaszat', 'demos/adatgyujto', 'demos/kezikonyv', 'demos/termekoldal-ellenorzo',
]

interface Sablon {
  angol: boolean
  /** The canonical address (never with a fragment) and the address the visitor is sent to (href, no-script refresh). */
  canonical: string
  cel: string
  /** A JavaScript expression for the address to go to: it decides what happens to the visitor's own query string and hash. */
  ugras: string
  /** The address as shown in the sentence. */
  megjelenit: string
}

function atiranyitoOldal(o: Sablon): string {
  const szoveg = o.angol
    ? { lang: 'en', cim: 'This page has moved · Ott Benjámin', mondat: 'This page has moved to', tovabb: 'Continue' }
    : { lang: 'hu', cim: 'Átköltözött oldal · Ott Benjámin', mondat: 'Ez az oldal átköltözött:', tovabb: 'Tovább' }
  return `<!doctype html>
<html lang="${szoveg.lang}">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${szoveg.cim}</title>
    <link rel="canonical" href="${o.canonical}" />
    <script>location.replace(${o.ugras})</script>
    <noscript><meta http-equiv="refresh" content="0; url=${o.cel}" /></noscript>
    <style>
      body { margin: 0; min-height: 100vh; display: grid; place-content: center; gap: 18px; padding: 24px; background: #0a2fbf; color: #fff; font: 400 17px/1.55 system-ui, sans-serif; }
      p { margin: 0; }
      a { color: inherit; }
    </style>
  </head>
  <body>
    <p>${szoveg.mondat} <a href="${o.cel}">${o.megjelenit}</a></p>
    <p><a href="${o.cel}">${szoveg.tovabb}</a></p>
  </body>
</html>
`
}

/** An old service-site address that moved to the same path on ev. */
function evOldal(ut: string, angol: boolean): string {
  const cel = `${EV}${ut}`
  return atiranyitoOldal({ angol, canonical: cel, cel, ugras: `${JSON.stringify(cel)} + location.search + location.hash`, megjelenit: `ev.ottbenjamin.hu${ut}` })
}

/**
 * Two old service-site routes that were about the CV and the experience. They land on this page's own sections: the CV is sent on request
 * (the contact section holds the request), the experience is the track record. The query string of a mailed link survives; the section
 * comes from here, not from the old link. e2e/regi-cimek.spec.ts holds the same list: change both together.
 */
const SAJAT_CELOK = [
  { ut: 'cv', szakasz: 'kapcsolat' },
  { ut: 'tapasztalat', szakasz: 'palya' },
]

function sajatOldal(szakasz: string): string {
  const cel = `/#${szakasz}`
  return atiranyitoOldal({ angol: false, canonical: APEX, cel, ugras: `${JSON.stringify('/')} + location.search + ${JSON.stringify(`#${szakasz}`)}`, megjelenit: `ottbenjamin.hu${cel}` })
}

/**
 * GitHub Pages cannot send headers, so the content security policy is a meta tag: the page runs and loads only its own files and may
 * talk only to the visit counter. Build only: the dev server needs inline scripts.
 */
function vedelem(): Plugin {
  const szamlalo = MERES_CIM.startsWith('http') ? ` ${new URL(MERES_CIM).origin}` : ''
  const csp = `default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' data:; connect-src 'self'${szamlalo}; base-uri 'none'; form-action 'none'`
  return {
    name: 'vedelem',
    apply: 'build',
    transformIndexHtml: (html) =>
      html.replace('<meta charset="utf-8" />', `<meta charset="utf-8" />\n    <meta http-equiv="Content-Security-Policy" content="${csp}" />`),
  }
}

function atiranyitok(): Plugin {
  return {
    name: 'atiranyitok',
    generateBundle() {
      for (const ut of REGI_CIMEK) {
        const angol = ut === 'en' || ut.startsWith('en/')
        this.emitFile({ type: 'asset', fileName: `${ut}/index.html`, source: evOldal(`/${ut}/`, angol) })
      }
      for (const { ut, szakasz } of SAJAT_CELOK) {
        this.emitFile({ type: 'asset', fileName: `${ut}/index.html`, source: sajatOldal(szakasz) })
      }
    },
  }
}

/**
 * The opening runs the AI example's own checks on the example's own recorded case, so there is one copy of both:
 * "virtual:ellenorzo" is public/ajanlatkeres/checks.js with exports, "virtual:eset" is the case "hianyos" from public/ajanlatkeres/index.html.
 */
const PELDA = 'public/ajanlatkeres/'
function pelda(): Plugin {
  const forras: Record<string, () => string> = {
    'virtual:ellenorzo': () => `${readFileSync(`${PELDA}checks.js`, 'utf8').replace(/^if \(typeof module.*$/m, '')}\nexport { edit, draft, money, count, netPrice }\n`,
    'virtual:eset': () => {
      const adat = /<script type="application\/json" id="data">(.*?)<\/script>/s.exec(readFileSync(`${PELDA}index.html`, 'utf8'))
      if (!adat) throw new Error('no recorded cases in the AI example page')
      return `export default ${JSON.stringify(JSON.parse(adat[1]).cases.find((c: { id: string }) => c.id === 'hianyos'))}`
    },
  }
  return {
    name: 'pelda',
    resolveId: (id) => (id in forras ? `\0${id}` : undefined),
    load: (id) => forras[id.slice(1)]?.(),
  }
}

export default defineConfig({
  build: { target: 'es2022', cssCodeSplit: false, rollupOptions: { input: ['index.html', 'adatvedelem/index.html'] } },
  define: { __MERES_CIM__: JSON.stringify(MERES_CIM) },
  plugins: [pelda(), cel(), vedelem(), atiranyitok()],
})
