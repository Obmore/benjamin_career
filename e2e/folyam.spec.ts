import { expect, test, type Page } from '@playwright/test'

// The moving opening, through its test hook on a software renderer (SwiftShader). The hook only admits the slow renderer; it never changes what is drawn.
test.use({
  launchOptions: {
    executablePath: process.env.CHROMIUM,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
  },
})
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => { window.__folyamProba = true })
  await page.goto('/')
  await expect(page.locator('.nyito')).toHaveClass(/mozog/)
})

/** The opening above the letter, where only the dust moves. */
async function kep(page: Page): Promise<Buffer> {
  const clip = await page.evaluate(() => {
    const g = document.querySelector('.nyito-szoveg .gombok')!.getBoundingClientRect()
    return { x: 0, y: g.bottom, width: innerWidth, height: document.querySelector('.level')!.getBoundingClientRect().top - g.bottom }
  })
  return page.screenshot({ clip })
}

test('the dust moves, and the switch stops it and is remembered', async ({ page }) => {
  await page.waitForTimeout(500)
  const a = await kep(page)
  await page.waitForTimeout(500)
  expect((await kep(page)).equals(a)).toBe(false)

  const gomb = page.locator('button.mozgas')
  await expect(gomb).toHaveAttribute('aria-pressed', 'true')
  await gomb.click()
  await expect(gomb).toHaveAttribute('aria-pressed', 'false')
  await expect(page.locator('.nyito')).not.toHaveClass(/mozog/)
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }))
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0)
  const b = await kep(page)
  await page.waitForTimeout(500)
  expect((await kep(page)).equals(b)).toBe(true)

  await page.reload()
  await expect(gomb).toHaveAttribute('aria-pressed', 'false')
  await expect(page.locator('.nyito')).not.toHaveClass(/mozog/)
})

test('a lost graphics context leaves the still picture', async ({ page }) => {
  await page.locator('canvas.folyam').evaluate((c: HTMLCanvasElement) => c.getContext('webgl2')!.getExtension('WEBGL_lose_context')!.loseContext())
  await expect(page.locator('.nyito')).not.toHaveClass(/mozog/)
  await expect(page.locator('canvas.folyam')).toBeHidden()
})
