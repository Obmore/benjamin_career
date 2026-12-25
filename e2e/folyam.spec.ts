import { expect, test, type Page } from '@playwright/test'
import { porFeny } from './por.ts'

// The moving opening, through its test hook on a software renderer (SwiftShader). The hook only admits the slow renderer; it never changes what is drawn.
test.use({
  launchOptions: {
    executablePath: process.env.CHROMIUM,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
  },
})
test.beforeEach(async ({ page }, info) => {
  if (info.title.startsWith('a slow device')) return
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
  // Two equal pictures half a second apart: moving dust never gives them (above). Asked again, because a slow runner may still be repainting after the jump to the top.
  await expect.poll(async () => {
    const b = await kep(page)
    await page.waitForTimeout(500)
    return (await kep(page)).equals(b)
  }).toBe(true)
  expect(await porFeny(page, 'canvas.racs')).toBeGreaterThan(300)

  await page.reload()
  await expect(gomb).toHaveAttribute('aria-pressed', 'false')
  await expect(page.locator('.nyito')).not.toHaveClass(/mozog/)
})

test('a lost graphics context leaves the still picture', async ({ page }) => {
  await page.locator('canvas.folyam').evaluate((c: HTMLCanvasElement) => c.getContext('webgl2')!.getExtension('WEBGL_lose_context')!.loseContext())
  await expect(page.locator('.nyito')).not.toHaveClass(/mozog/)
  await expect(page.locator('canvas.folyam')).toBeHidden()
  expect(await porFeny(page, 'canvas.racs')).toBeGreaterThan(300)
  await expect(page.locator('button.mozgas')).toBeDisabled()
})

test('the moving dust keeps clear of the texts', async ({ page }) => {
  expect(await porFeny(page, 'canvas.folyam')).toBeGreaterThan(300)
  const feny = await page.locator('canvas.folyam').evaluate((c: HTMLCanvasElement) => new Promise<number[]>((kesz) => requestAnimationFrame(() => {
    const o = c.getBoundingClientRect()
    const k = c.width / o.width
    const m = new OffscreenCanvas(c.width, c.height).getContext('2d')!
    m.drawImage(c, 0, 0)
    kesz([...document.querySelectorAll('.nyito h1, .alcim, .nyito-szoveg .gombok, .tenyek, .lepes')].map((e) => {
      const r = e.getBoundingClientRect()
      const d = m.getImageData((r.left - o.left) * k, (r.top - o.top) * k, r.width * k, r.height * k).data
      let n = 0
      for (let i = 3; i < d.length; i += 4) n = Math.max(n, d[i])
      return n
    }))
  })))
  expect(feny).toHaveLength(7)
  for (const n of feny) expect(n).toBeLessThan(20)
})

test('nothing is drawn while the opening is off screen', async ({ page }) => {
  await page.evaluate(() => {
    const p = WebGL2RenderingContext.prototype
    const eredeti = p.drawArrays
    document.body.dataset.rajz = '0'
    p.drawArrays = function (...a) {
      document.body.dataset.rajz = String(Number(document.body.dataset.rajz) + 1)
      eredeti.apply(this, a)
    }
  })
  const rajz = (): Promise<number> => page.evaluate(() => Number(document.body.dataset.rajz))
  await expect.poll(rajz).toBeGreaterThan(0)
  await page.evaluate(() => scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }))
  await page.waitForTimeout(500)
  const all = await rajz()
  await page.waitForTimeout(500)
  expect(await rajz()).toBe(all)
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }))
  await expect.poll(rajz).toBeGreaterThan(all)
})

// Frames come from the test, with their own clock, on a renderer that does not give its name.
test('a slow device falls back to the still picture, a steady 30 fps with late frames does not', async ({ page }) => {
  await page.addInitScript(() => {
    const p = WebGL2RenderingContext.prototype
    const eredeti = p.getParameter
    p.getParameter = function (n) { return n === 0x9246 || n === p.RENDERER ? 'test card' : eredeti.call(this, n) }
    p.drawArrays = () => {}
    let sor: FrameRequestCallback[] = []
    let ora = 1000
    window.requestAnimationFrame = (f) => sor.push(f)
    window.cancelAnimationFrame = () => { sor = [] }
    Object.assign(window, { leptet: (db: number, ms: number) => {
      for (let i = 0; i < db; i++) {
        const most = sor
        sor = []
        ora += ms
        for (const f of most) f(ora)
      }
    } })
  })
  await page.goto('/')
  const nyito = page.locator('.nyito')
  await expect(nyito).toHaveClass(/mozog/)
  await page.evaluate(() => document.fonts.ready)
  const leptet = (db: number, ms: number): Promise<void> => page.evaluate(([d, m]) => (window as unknown as { leptet(d: number, m: number): void }).leptet(d, m), [db, ms])
  for (let i = 0; i < 12; i++) {
    await leptet(50, 33.3)
    await leptet(10, 50)
  }
  await expect(nyito).toHaveClass(/mozog/)
  await leptet(240, 80)
  await expect(nyito).not.toHaveClass(/mozog/)
  await expect(page.locator('button.mozgas')).toBeDisabled()
})
