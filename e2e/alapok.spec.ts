import { expect, test } from '@playwright/test'

// What a visitor only notices when it is missing: the phone menu by keyboard and on a low screen, a page without script, on paper,
// in Windows high contrast, and the content security policy.

test('the phone menu: the next Tab goes into it, tabbing or tapping out closes it', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'phone only')
  await page.goto('/')
  const gomb = page.locator('.menu-gomb')
  await gomb.click()
  await page.keyboard.press('Tab')
  await expect(page.locator('#menu a').first()).toBeFocused()
  await page.locator('#menu a').last().focus()
  await page.keyboard.press('Tab')
  await expect(gomb).toHaveAttribute('aria-expanded', 'false')
  await gomb.click()
  await expect(gomb).toHaveAttribute('aria-expanded', 'true')
  await page.mouse.click(200, 700)
  await expect(gomb).toHaveAttribute('aria-expanded', 'false')
})

test('the phone menu fits a low screen (400% zoom) and scrolls there', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'phone only')
  await page.setViewportSize({ width: 341, height: 192 })
  await page.goto('/')
  await page.locator('.menu-gomb').click()
  expect(await page.locator('#menu').evaluate((m) => m.getBoundingClientRect().bottom)).toBeLessThanOrEqual(192)
  await page.locator('#menu a').last().scrollIntoViewIfNeeded()
  await expect(page.locator('#menu a').last()).toBeInViewport({ ratio: 0.9 })
})

test('without script there is no key that does nothing', async ({ browser }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false })
  const page = await ctx.newPage()
  await page.goto('/')
  await expect(page.locator('.menu-gomb')).toBeHidden()
  await expect(page.locator('button.mozgas')).toBeHidden()
  await ctx.close()
})

test('on paper no text is pale on white', async ({ page }) => {
  await page.goto('/')
  await page.emulateMedia({ media: 'print' })
  const halvany = await page.evaluate(() => {
    const feny = (szin: string): number => {
      const [r, g, b] = szin.match(/[\d.]+/g)!.map((x) => { const c = Number(x) / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 })
      return 0.2126 * r + 0.7152 * g + 0.0722 * b
    }
    return [...document.querySelectorAll<HTMLElement>('body *')]
      .filter((e) => e.offsetParent && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim()))
      .filter((e) => 1.05 / (feny(getComputedStyle(e).color) + 0.05) < 4.5)
      .map((e) => e.textContent!.trim().slice(0, 40))
  })
  expect(halvany).toEqual([])
})

test.describe('Windows high contrast', () => {
  test.use({ forcedColors: 'active' })
  test('the main keys and the sheets keep an outline', async ({ page }) => {
    await page.goto('/')
    for (const s of ['.nyito-szoveg .gomb.fo', '.level', '.tetel.all']) {
      expect(await page.locator(s).first().evaluate((e) => getComputedStyle(e).borderTopWidth), s).toBe('1px')
    }
  })
})

test('the security policy is there and blocks nothing the page needs', async ({ page }) => {
  await page.addInitScript(() => {
    Object.assign(window, { tiltva: [] })
    document.addEventListener('securitypolicyviolation', (e) => (window as unknown as { tiltva: string[] }).tiltva.push(`${e.violatedDirective} ${e.blockedURI}`))
  })
  for (const ut of ['/', '/adatvedelem/']) {
    await page.goto(ut)
    await expect(page.locator('meta[http-equiv="Content-Security-Policy"]')).toHaveAttribute('content', /default-src 'none'; script-src 'self'/)
    // The page's own font arrives, and so does the counter's message.
    await expect.poll(() => page.evaluate(() => [...document.fonts].filter((f) => f.status === 'loaded').length)).toBeGreaterThan(0)
    await page.waitForTimeout(300)
    expect(await page.evaluate(() => (window as unknown as { tiltva: string[] }).tiltva), ut).toEqual([])
  }
})
