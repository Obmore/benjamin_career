import { defineConfig, type Plugin } from 'vite'

/**
 * Where the build goes. ELES=1 is the live site on ottbenjamin.hu (indexed; check:privacy then refuses any open owner question).
 * Anything else is the preview on karrier.ottbenjamin.hu: search engines are kept out (a robots meta tag and robots.txt).
 */
const ELES = process.env.ELES === '1'
const HOST = ELES ? 'ottbenjamin.hu' : 'karrier.ottbenjamin.hu'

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

export default defineConfig({
  build: { target: 'es2022', cssCodeSplit: false },
  plugins: [cel()],
})
