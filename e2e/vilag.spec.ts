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

/**
 * The brightest pixel (0..255 luma) in each of two bands of a screenshot, given as [from, to) in CSS px of the screenshot's own height.
 * The decoding runs in the page, so it works at any device pixel ratio.
 */
async function legvilagosabb(page: Page, kep: Buffer, magassag: number, savok: [number, number][]): Promise<number[]> {
  return page.evaluate(async ({ b64, magassag, savok }) => {
    const img = new Image()
    img.src = `data:image/png;base64,${b64}`
    await img.decode()
    const c = document.createElement('canvas')
    c.width = img.width
    c.height = img.height
    const x = c.getContext('2d')!
    x.drawImage(img, 0, 0)
    const k = img.height / magassag
    return savok.map(([felul, alul]) => {
      const sor = Math.round(felul * k)
      const d = x.getImageData(0, sor, c.width, Math.max(1, Math.round(alul * k) - sor)).data
      let m = 0
      for (let i = 0; i < d.length; i += 4) m = Math.max(m, 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2])
      return Math.round(m)
    })
  }, { b64: kep.toString('base64'), magassag, savok })
}

test('the world takes over the opening and the 2D trace rests', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('html')).toHaveClass(/vilag-be/, { timeout: 30000 })
  await expect(page.locator('canvas.jel')).toBeHidden()
  await expect(page.locator('canvas.vilag')).toBeVisible()
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Villamosmérnök vagyok')
})

test('the picture stays in the band above the headline', async ({ page }) => {
  // On the software renderer every call that needs a drawn frame (a screenshot, a box) waits for one frame of 150 000 particles: about a second
  // here, two to three times that on a CI runner. This test used to make six such calls and took 21.5 s of its 30 s limit on a CI runner
  // (a probe run, 2026-12-21), so a slightly slower first attempt timed out while the retry passed. Now it asks the page once for its boxes
  // and takes one screenshot, and it is allowed three times the default time (test.slow).
  test.slow()
  await page.goto('/')
  await expect(page.locator('html')).toHaveClass(/vilag-be/, { timeout: 30000 })
  // hide the text and the labels, so only the picture is measured
  await page.addStyleTag({ content: '.nyito-szoveg, .meresor { visibility: hidden !important }' })
  await page.waitForTimeout(1500)
  const { x, y, szeles, magassag, hatar } = await page.evaluate(() => {
    const n = document.getElementById('nyito')!.getBoundingClientRect()
    const t = document.querySelector('.nyito-szoveg')!.getBoundingClientRect()
    return { x: n.x, y: n.y, szeles: n.width, magassag: Math.round(n.height) - 100, hatar: Math.round(t.y - n.y) }
  })
  // one picture of the opening down to 100 px above its end; the two bands are read from it
  const kep = await page.screenshot({ clip: { x, y, width: szeles, height: magassag } })
  const [fent, lent] = await legvilagosabb(page, kep, magassag, [[0, hatar], [hatar + 8, magassag]])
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
