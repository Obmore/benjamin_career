import { expect, test } from '@playwright/test'

// Every address the old service site published on ottbenjamin.hu (its sitemap and its four live demos, 2026-12-21) must answer
// 200 here and forward to the same path on ev.ottbenjamin.hu. The list is the same as REGI_CIMEK in vite.config.ts: change both together.
const REGI = [
  '/munkaim/', '/megrendeles/', '/cra-elozures/', '/adatkezeles/', '/impresszum/', '/aszf/',
  '/en/', '/en/works/', '/en/packages/', '/en/imprint/',
  '/demos/lapszabaszat/', '/demos/adatgyujto/', '/demos/kezikonyv/', '/demos/termekoldal-ellenorzo/',
]
const EV = 'https://ev.ottbenjamin.hu'
const EV_VALASZ = { contentType: 'text/html', body: '<!doctype html><title>ev</title>' }

for (const ut of REGI) {
  test(`${ut} answers 200 and forwards to ev.ottbenjamin.hu${ut}`, async ({ page, request }) => {
    const valasz = await request.get(ut)
    expect(valasz.status()).toBe(200)
    const html = await valasz.text()
    expect(html).toContain(`<link rel="canonical" href="${EV}${ut}" />`)
    expect(html).not.toMatch(/noindex/i)
    await page.route(`${EV}/**`, (route) => route.fulfill(EV_VALASZ))
    // The query string and the hash of a mailed link survive the forward.
    await page.goto(`${ut}?utm_source=level#reszlet`)
    await page.waitForURL(`${EV}${ut}?utm_source=level#reszlet`)
  })
}

// Two old routes were about the CV and the experience: on this site they land on the page's own sections, never on ev.
// The list is the same as SAJAT_CELOK in vite.config.ts: change both together.
const SAJAT = [
  { ut: '/cv/', szakasz: 'kapcsolat' },
  { ut: '/tapasztalat/', szakasz: 'palya' },
]
for (const { ut, szakasz } of SAJAT) {
  test(`${ut} answers 200 and lands on the #${szakasz} section of this page`, async ({ page, request }) => {
    const valasz = await request.get(ut)
    expect(valasz.status()).toBe(200)
    const html = await valasz.text()
    expect(html).toContain('<link rel="canonical" href="https://ottbenjamin.hu/" />')
    expect(html).not.toMatch(/noindex/i)
    expect(html).not.toContain('ev.ottbenjamin.hu')
    // The query string of a mailed link survives; the section comes from here, not from the old link's own hash.
    await page.goto(`${ut}?utm_source=level#maradjon-ki`)
    await page.waitForURL(`/?utm_source=level#${szakasz}`)
    await expect(page.locator(`section#${szakasz}`)).toHaveCount(1)
    await expect(page.locator(`section#${szakasz}`)).toBeInViewport()
  })
}

for (const { ut, szakasz } of SAJAT) {
  test(`with no script ${ut} still lands on the #${szakasz} section (a meta refresh inside noscript)`, async ({ browser }) => {
    const ctx = await browser.newContext({ javaScriptEnabled: false })
    const page = await ctx.newPage()
    await page.goto(ut)
    await page.waitForURL(`/#${szakasz}`)
    await ctx.close()
  })
}

test('with no script the page still forwards (a meta refresh inside noscript)', async ({ browser }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false })
  await ctx.route(`${EV}/**`, (route) => route.fulfill(EV_VALASZ))
  const page = await ctx.newPage()
  await page.goto('/cra-elozures/')
  await page.waitForURL(`${EV}/cra-elozures/`)
  await ctx.close()
})

test('the career page itself is not an old address: / stays here', async ({ page }) => {
  await page.goto('/')
  await expect(page).toHaveURL(/localhost:4322\/$/)
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Villamosmérnök vagyok')
})
