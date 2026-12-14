import { expect, test, type Page } from '@playwright/test'

// The 3D world, through its test hook on a software renderer (SwiftShader). The hook only admits the slow renderer; it never changes what is drawn.
test.use({
  launchOptions: {
    executablePath: process.env.CHROMIUM,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
  },
})
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => { (window as Window & { __vilagProba?: object }).__vilagProba = { szoftveres: true } })
})

/** The brightest pixel (0..255 luma) of a screenshot of the opening, in a band of rows given in CSS px from the top of the opening. */
async function legvilagosabb(page: Page, felul: number, alul: number): Promise<number> {
  const nyito = page.locator('#nyito')
  const box = (await nyito.boundingBox())!
  const kep = await page.screenshot({ clip: { x: box.x, y: box.y + felul, width: box.width, height: alul - felul } })
  return page.evaluate(async (b64) => {
    const img = new Image()
    img.src = `data:image/png;base64,${b64}`
    await img.decode()
    const c = document.createElement('canvas')
    c.width = img.width
    c.height = img.height
    const x = c.getContext('2d')!
    x.drawImage(img, 0, 0)
    const d = x.getImageData(0, 0, c.width, c.height).data
    let m = 0
    for (let i = 0; i < d.length; i += 4) m = Math.max(m, 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2])
    return Math.round(m)
  }, kep.toString('base64'))
}

test('the world takes over the opening and the 2D trace rests', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('html')).toHaveClass(/vilag-be/, { timeout: 30000 })
  await expect(page.locator('canvas.jel')).toBeHidden()
  await expect(page.locator('canvas.vilag')).toBeVisible()
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Villamosmérnök vagyok')
})

test('the picture stays in the band above the headline', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('html')).toHaveClass(/vilag-be/, { timeout: 30000 })
  // hide the text and the labels, so only the picture is measured
  await page.addStyleTag({ content: '.nyito-szoveg, .csatorna, .meresor { visibility: hidden !important }' })
  await page.waitForTimeout(1500)
  const nyito = (await page.locator('#nyito').boundingBox())!
  const szoveg = (await page.locator('.nyito-szoveg').boundingBox())!
  const hatar = Math.round(szoveg.y - nyito.y)
  const fent = await legvilagosabb(page, 0, hatar)
  const lent = await legvilagosabb(page, hatar + 8, Math.round(nyito.height) - 100)
  expect(fent).toBeGreaterThan(200) // the signal and the instrument are bright
  expect(lent).toBeLessThan(140) // under the headline only the dim specks and discs of the ground
})

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' })
  test('the world is one still frame', async ({ page }) => {
    await page.goto('/')
    await expect(page.locator('html')).toHaveClass(/vilag-be/, { timeout: 30000 })
    const vaszon = page.locator('canvas.vilag')
    const a = await vaszon.screenshot()
    await page.waitForTimeout(600)
    const b = await vaszon.screenshot()
    expect(a.equals(b)).toBe(true)
  })
})
