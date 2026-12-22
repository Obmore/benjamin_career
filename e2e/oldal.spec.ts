import { expect, test, type Page } from '@playwright/test'
import { porFeny } from './por.ts'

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

/** The still picture's pixels, as text. */
const allokep = (page: Page): Promise<string> => page.locator('canvas.racs').evaluate((c: HTMLCanvasElement) => c.toDataURL())

test('without a fast GPU the opening keeps its still picture, dust and data lines included', async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => document.fonts.ready)
  await expect(page.locator('.nyito')).not.toHaveClass(/mozog/)
  await expect(page.locator('canvas.folyam')).toBeHidden()
  // Between the letter and the checks (or, in one column, left of the checks) there are bright dots.
  const pontok = await page.evaluate(() => {
    const c = document.querySelector<HTMLCanvasElement>('canvas.racs')!
    const o = c.getBoundingClientRect()
    const level = document.querySelector('.level')!.getBoundingClientRect()
    const elso = document.querySelector('.tetel')!.getBoundingClientRect()
    const k = c.width / o.width
    const bal = level.right <= elso.left ? level.right : level.left
    const d = c.getContext('2d')!.getImageData((bal - o.left + 1) * k, (elso.top - o.top) * k, (elso.left - bal - 2) * k, 200 * k).data
    let n = 0
    for (let i = 3; i < d.length; i += 4) if (d[i] > 240) n++
    return n
  })
  expect(pontok).toBeGreaterThan(300)
  // Above the letter there is only dust.
  expect(await porFeny(page, 'canvas.racs')).toBeGreaterThan(300)
  await expect(page.locator('button.mozgas')).toBeDisabled()
  await expect(page.locator('button.mozgas')).toHaveText('Mozgás: ki')
})

test('the example on the opening is the example page\'s first case, word for word', async ({ page }) => {
  await page.goto('/ajanlatkeres/')
  const eset = await page.evaluate(() => {
    const { cases } = JSON.parse(document.getElementById('data')!.textContent!)
    return cases.find((c: { id: string }) => c.id === 'tiszta')
  })
  await page.goto('/')
  const sima = (s: string): string => s.replace(/\s+/g, ' ').trim()
  const szoveg = async (s: string): Promise<string> => sima(await page.locator(s).innerText())
  expect(await szoveg('.level')).toContain(sima(eset.letter.body))
  const forint = (n: number): string => `nettó ${String(n).replace(/\B(?=(\d{3})+$)/g, ' ')} Ft`
  for (const [i, sor] of eset.lines.entries()) {
    const tetel = page.locator('.tetel').nth(i)
    await expect(tetel.locator('b')).toHaveText(sor.what)
    await expect(tetel.locator('span')).toHaveText(`${sor.quantity} ${sor.unit}, ${forint(sor.net)}`)
    await expect(page.locator('.level mark').nth(i)).toHaveText(sor.words)
  }
  await expect(page.locator('.osszesen')).toHaveText(`Összesen ${forint(eset.lines.reduce((o: number, s: { net: number }) => o + s.net, 0))}`)
})

test('the approval decides on the spot, and can start again; without a script its keys are links', async ({ page, browser }) => {
  await page.goto('/')
  const doboz = page.locator('.dontes')
  for (const [gomb, eredmeny] of [['Jóváhagyom a választ', 'Jóváhagyva'], ['Elutasítom', 'Elutasítva']]) {
    await doboz.getByRole('button', { name: gomb }).click()
    await expect(doboz.locator('b')).toHaveText(eredmeny)
    await expect(doboz.locator('b')).toBeFocused()
    await doboz.getByRole('button', { name: 'Újrakezdem' }).click()
    await expect(doboz.getByRole('button', { name: gomb })).toBeFocused()
  }
  await expect(doboz.getByRole('link', { name: 'Javítok rajta' })).toHaveAttribute('href', '/ajanlatkeres/#tiszta')
  const ctx = await browser.newContext({ javaScriptEnabled: false })
  const nelkul = await ctx.newPage()
  await nelkul.goto('/')
  await expect(nelkul.locator('.dontes a[href="/ajanlatkeres/#tiszta"]')).toHaveCount(3)
  await ctx.close()
})

test('nothing sticks out sideways at any width, not even clipped by the opening', async ({ page, isMobile }) => {
  test.skip(isMobile, 'one browser is enough: the widths are set here')
  await page.goto('/')
  for (const width of [320, 390, 700, 701, 860, 1024, 1279, 1280, 1366, 1440, 1700, 1920]) {
    await page.setViewportSize({ width, height: 900 })
    const kilog = await page.evaluate(() => {
      const w = document.documentElement.clientWidth
      const tul = [...document.querySelectorAll('body *')].filter((e) => {
        const r = e.getBoundingClientRect()
        return r.width > 0 && r.height > 0 && (r.right > w + 0.5 || (r.left < -0.5 && !e.matches('.ugras')))
      })
      return [document.documentElement.scrollWidth - w, ...tul.map((e) => e.className || e.tagName)]
    })
    expect(kilog, `at ${width} px`).toEqual([0])
  }
})

test('the dust keeps clear of the texts', async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => document.fonts.ready)
  // The dotted ground (at most 0.42 strong) may run behind the captions, the dust may not touch anything readable.
  const feny = await page.evaluate(() => {
    const c = document.querySelector<HTMLCanvasElement>('canvas.racs')!
    const o = c.getBoundingClientRect()
    const k = c.width / o.width
    return [...document.querySelectorAll('.nyito h1, .alcim, .nyito-szoveg .gombok, .lepes')].map((e) => {
      const r = e.getBoundingClientRect()
      const d = c.getContext('2d')!.getImageData((r.left - o.left) * k, (r.top - o.top) * k, r.width * k, r.height * k).data
      let m = 0
      for (let i = 3; i < d.length; i += 4) m = Math.max(m, d[i])
      return m
    })
  })
  expect(feny).toHaveLength(6)
  for (const m of feny) expect(m).toBeLessThan(130)
})

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' })
  test('draws one still frame and the motion switch is disabled', async ({ page }) => {
    await page.goto('/')
    await page.evaluate(() => document.fonts.ready)
    const kep = await allokep(page)
    await page.waitForTimeout(400)
    expect(await allokep(page)).toBe(kep)
    expect(kep.length).toBeGreaterThan(20000)
    await expect(page.locator('button.mozgas')).toBeDisabled()
  })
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
