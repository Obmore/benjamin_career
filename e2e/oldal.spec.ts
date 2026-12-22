import { expect, test } from '@playwright/test'

test('the first screen has real text at once, without JavaScript', async ({ browser }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false })
  const page = await ctx.newPage()
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Villamosmérnök vagyok')
  // The stylesheet is a <link>, so the page keeps its look with no script.
  const hatter = await page.evaluate(() => getComputedStyle(document.body).backgroundColor)
  expect(hatter).not.toBe('rgba(0, 0, 0, 0)')
  await ctx.close()
})

test('no phone link, no downloadable CV; the CV request is an e-mail', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('a[href^="tel:"]')).toHaveCount(0)
  await expect(page.locator('a[href$=".pdf"], a[download]')).toHaveCount(0)
  const cv = page.locator('[data-cv]').first()
  await expect(cv).toHaveText(/CV-t kérek/)
})

test('the CV request goes to the cv@ address, shown as text too, and the current jobs stay generic', async ({ page }) => {
  await page.goto('/')
  const gomb = page.locator('.kapcsolat a[data-cv]')
  await expect(gomb).toHaveAttribute('href', 'mailto:cv@ottbenjamin.hu?subject=CV-k%C3%A9r%C3%A9s')
  await expect(page.locator('.kapcsolat .kicsi')).toContainText('cv@ottbenjamin.hu')
  await expect(page.locator('[data-cv][href^="mailto:"]')).toHaveCount(1)
  // The two current jobs are described, not named, on the public page (project rule).
  const palya = page.locator('.idovonal li')
  await expect(palya.nth(0)).toContainText('Műszaki projektmenedzser, főállásban')
  await expect(palya.nth(1)).toContainText('Részmunkaidős megbízás egy energetikai cégnél')
  // No open owner question may reach the page.
  expect(await page.locator('body').innerText()).not.toContain('[KÉRDÉS')
})

test('without a fast GPU the world stays closed and the 2D trace is the picture', async ({ page }) => {
  await page.goto('/')
  await page.waitForTimeout(1500)
  await expect(page.locator('html')).not.toHaveClass(/vilag-be/)
  await expect(page.locator('canvas.jel')).toBeVisible()
})

test('the page never scrolls sideways', async ({ page }) => {
  await page.goto('/')
  const tul = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(tul).toBeLessThanOrEqual(0)
})

test('the trace stays above the headline', async ({ page }) => {
  await page.goto('/')
  const [jel, cim] = await Promise.all([
    page.locator('canvas.jel').boundingBox(),
    page.locator('.nyito-szoveg').boundingBox(),
  ])
  expect(jel && cim).toBeTruthy()
  // The canvas covers the screen, but the drawing band ends above the text: sample the pixels under the H1.
  const ures = await page.evaluate(() => {
    const c = document.querySelector<HTMLCanvasElement>('canvas.jel')!
    const t = document.querySelector<HTMLElement>('.nyito-szoveg')!
    const ctx = c.getContext('2d')!
    const k = c.width / c.clientWidth
    const y = (t.getBoundingClientRect().top - c.getBoundingClientRect().top + 8) * k
    const sav = ctx.getImageData(0, Math.round(y), c.width, Math.max(1, Math.round(c.height - y)))
    let jelolt = 0
    for (let i = 3; i < sav.data.length; i += 4) if (sav.data[i] > 40) jelolt++
    return jelolt
  })
  expect(ures).toBe(0)
})

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' })
  test('draws one still frame and the motion switch is disabled', async ({ page }) => {
    await page.goto('/')
    const kep1 = await page.locator('canvas.jel').evaluate((c: HTMLCanvasElement) => c.toDataURL())
    await page.waitForTimeout(400)
    const kep2 = await page.locator('canvas.jel').evaluate((c: HTMLCanvasElement) => c.toDataURL())
    expect(kep1).toBe(kep2)
    expect(kep1.length).toBeGreaterThan(2000)
    await expect(page.locator('button.mozgas')).toBeDisabled()
  })
})

test('the motion switch stops the trace and remembers it', async ({ page }) => {
  await page.goto('/')
  const gomb = page.locator('button.mozgas')
  await expect(gomb).toHaveAttribute('aria-pressed', 'true')
  await gomb.click()
  await expect(gomb).toHaveAttribute('aria-pressed', 'false')
  const kep1 = await page.locator('canvas.jel').evaluate((c: HTMLCanvasElement) => c.toDataURL())
  await page.waitForTimeout(400)
  const kep2 = await page.locator('canvas.jel').evaluate((c: HTMLCanvasElement) => c.toDataURL())
  expect(kep1).toBe(kep2)
  await page.reload()
  await expect(page.locator('button.mozgas')).toHaveAttribute('aria-pressed', 'false')
})

test('phone menu opens, and Escape closes it and returns focus', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'phone only')
  await page.goto('/')
  const gomb = page.locator('.menu-gomb')
  await gomb.click()
  await expect(gomb).toHaveAttribute('aria-expanded', 'true')
  await expect(page.locator('#menu a').first()).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(gomb).toHaveAttribute('aria-expanded', 'false')
  await expect(gomb).toBeFocused()
})
