import { expect, test } from '@playwright/test'

// What search engines and chat apps see: the canonical address, the share card (Open Graph), robots.txt and sitemap.xml.
// ELES=1 is the live build (indexed, with a sitemap); anything else is the preview (kept out of search engines, no sitemap).
// The test reads the same variable the build does, so `ELES=1 npm run check` checks the live build.
const ELES = process.env.ELES === '1'
const APEX = 'https://ottbenjamin.hu/'

/** Width and height of a JPEG, from its first start-of-frame segment. */
function jpegMeret(b: Buffer): { w: number; h: number } {
  expect(b.subarray(0, 2).toString('hex')).toBe('ffd8')
  let i = 2
  while (i + 9 < b.length) {
    expect(b[i]).toBe(0xff)
    const jel = b[i + 1]
    const sof = jel >= 0xc0 && jel <= 0xcf && jel !== 0xc4 && jel !== 0xc8 && jel !== 0xcc
    if (sof) return { h: b.readUInt16BE(i + 5), w: b.readUInt16BE(i + 7) }
    i += 2 + b.readUInt16BE(i + 2)
  }
  throw new Error('no start-of-frame segment in the JPEG')
}

test('the page has one canonical address, the apex', async ({ page }) => {
  await page.goto('/')
  const canonical = page.locator('head link[rel="canonical"]')
  await expect(canonical).toHaveCount(1)
  await expect(canonical).toHaveAttribute('href', APEX)
})

test('the live build can be indexed, the preview cannot', async ({ page }) => {
  await page.goto('/')
  const robots = page.locator('head meta[name="robots"]')
  if (ELES) await expect(robots).toHaveCount(0)
  else await expect(robots).toHaveAttribute('content', 'noindex, nofollow')
})

test('the share card repeats the page title and description, and shows the headline', async ({ page }) => {
  await page.goto('/')
  const meta = (attr: 'name' | 'property', nev: string) => page.locator(`head meta[${attr}="${nev}"]`)
  const tartalom = async (attr: 'name' | 'property', nev: string) => {
    await expect(meta(attr, nev)).toHaveCount(1)
    return meta(attr, nev).getAttribute('content')
  }
  expect(await tartalom('property', 'og:title')).toBe(await page.title())
  expect(await tartalom('property', 'og:description')).toBe(await tartalom('name', 'description'))
  expect(await tartalom('property', 'og:url')).toBe(APEX)
  expect(await tartalom('property', 'og:type')).toBe('website')
  expect(await tartalom('property', 'og:locale')).toBe('hu_HU')
  expect(await tartalom('name', 'twitter:card')).toBe('summary_large_image')
  expect(await tartalom('property', 'og:image')).toBe(`${APEX}og-rutinmunka.jpg`)
  expect(await tartalom('property', 'og:image:type')).toBe('image/jpeg')
  expect(await tartalom('property', 'og:image:width')).toBe('1200')
  expect(await tartalom('property', 'og:image:height')).toBe('630')
  // The picture shows the headline, so its alt text is the headline (the page's non-breaking hyphen aside).
  const h1 = (await page.getByRole('heading', { level: 1 }).innerText()).replace(/\u2011/g, '-').replace(/\s+/g, ' ').trim()
  expect(await tartalom('property', 'og:image:alt')).toBe(h1)
})

test('both pages of the AI example share the same picture as the main page', async ({ page }) => {
  const kepAdatok = () =>
    page
      .locator('head meta[property^="og:image"], head meta[name="twitter:card"]')
      .evaluateAll((tagek) => tagek.map((t) => [t.getAttribute('property') ?? t.getAttribute('name'), t.getAttribute('content')]))
  await page.goto('/')
  const fooldal = await kepAdatok()
  expect(fooldal).toHaveLength(6)
  for (const ut of ['/ajanlatkeres/', '/ajanlatkeres/en/']) {
    await page.goto(ut)
    expect(await kepAdatok(), ut).toEqual(fooldal)
  }
})

test('the share picture is a 1200 x 630 JPEG of a few hundred KB at most', async ({ page, request }) => {
  await page.goto('/')
  const url = await page.locator('head meta[property="og:image"]').getAttribute('content')
  // The tag names the live address; the same path is served here.
  const valasz = await request.get(new URL(url!).pathname)
  expect(valasz.status()).toBe(200)
  expect(valasz.headers()['content-type']).toBe('image/jpeg')
  const kep = await valasz.body()
  expect(kep.length).toBeLessThan(300_000)
  expect(jpegMeret(kep)).toEqual({ w: 1200, h: 630 })
})

test('robots.txt and sitemap.xml: the live build lists its real pages, the preview stays closed', async ({ request }) => {
  const robots = await (await request.get('/robots.txt')).text()
  const sitemap = await request.get('/sitemap.xml')
  if (ELES) {
    expect(robots).toContain('Allow: /')
    expect(robots).not.toContain('Disallow')
    expect(robots).toContain(`Sitemap: ${APEX}sitemap.xml`)
    expect(sitemap.status()).toBe(200)
    expect(sitemap.headers()['content-type']).toContain('xml')
    // Only real pages: no forwarding page of the old service site (see REGI_CIMEK in vite.config.ts), no 404 page.
    const cimek = [...(await sitemap.text()).matchAll(/<loc>([^<]*)<\/loc>/g)].map((m) => m[1])
    expect(cimek).toEqual([APEX, `${APEX}ajanlatkeres/`, `${APEX}ajanlatkeres/en/`])
  } else {
    expect(robots).toContain('Disallow: /')
    expect(robots).not.toContain('Sitemap')
    // vite preview may answer an unknown path with the page itself; what matters is that no sitemap is published.
    expect(await sitemap.text()).not.toContain('<urlset')
  }
})
