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
  await gomb.click()
  await page.locator('.nev').click()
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

for (const colorScheme of ['dark', 'light'] as const) {
  test.describe(`Windows high contrast, ${colorScheme}`, () => {
    test.use({ forcedColors: 'active', colorScheme })
    test('the main keys and the sheets keep an outline, the letter and the arrow can be read', async ({ page }) => {
      await page.goto('/')
      await page.evaluate(() => document.fonts.ready)
      for (const s of ['.nyito-szoveg .gomb.fo', '.level', '.tetel.all']) {
        expect(await page.locator(s).first().evaluate((e) => getComputedStyle(e).borderTopWidth), s).toBe('1px')
      }
      /** The strongest contrast (WCAG ratio) between any pixel of a picture and its corner, the ground: what the eye gets, whatever the styles say. */
      const kontraszt = (kep: Buffer): Promise<number> => page.evaluate(async (b64) => {
        const k = await createImageBitmap(new Blob([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))]))
        const c = new OffscreenCanvas(k.width, k.height).getContext('2d')!
        c.drawImage(k, 0, 0)
        const d = c.getImageData(0, 0, k.width, k.height).data
        const feny = (i: number): number => [0.2126, 0.7152, 0.0722].reduce((o, s, j) => {
          const x = d[i + j] / 255
          return o + s * (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)
        }, 0)
        let max = 1
        for (let i = 4; i < d.length; i += 4) max = Math.max(max, (Math.max(feny(0), feny(i)) + 0.05) / (Math.min(feny(0), feny(i)) + 0.05))
        return max
      }, kep.toString('base64'))
      const jelek = page.locator('.level mark')
      for (let i = 0; i < await jelek.count(); i++) {
        // The upper part of the box: the letters without the dotted underline.
        await jelek.nth(i).evaluate((e) => e.scrollIntoView({ block: 'center', behavior: 'instant' }))
        const o = (await jelek.nth(i).boundingBox())!
        // Never a fullPage shot here: Playwright drops the forced colours for it.
        expect(await kontraszt(await page.screenshot({ clip: { ...o, height: 16 } })), `request ${i + 1}`).toBeGreaterThan(4.5)
      }
      await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }))
      const g = (await page.locator('.nyito-szoveg .gomb.fo').boundingBox())!
      expect(await kontraszt(await page.screenshot({ clip: { x: g.x + g.width - 40, y: g.y + 12, width: 30, height: g.height - 24 } })), 'arrow').toBeGreaterThan(4.5)
    })
    test('a chosen key and a chosen product take the highlight colours, the others do not', async ({ page }) => {
      await page.goto('/')
      /** The computed ground and ink, and what the two system colours are here. */
      const szin = (s: string): Promise<string[]> => page.locator(s).evaluate((e) => [getComputedStyle(e).backgroundColor, getComputedStyle(e).color])
      const kiemelt = await page.evaluate(() => {
        const p = document.body.appendChild(document.createElement('p'))
        p.style.cssText = 'forced-color-adjust: none; background-color: Highlight; color: HighlightText'
        return [getComputedStyle(p).backgroundColor, getComputedStyle(p).color]
      })
      await page.locator('#termek').selectOption('MV-K18-24')
      await page.locator('[data-reszben]').click()
      await page.locator('[data-jo]').click()
      for (const s of ['#termek', '[data-reszben]', '[data-jo]']) await expect.poll(() => szin(s), s).toEqual(kiemelt)
      for (const s of ['[data-kerdez]', '[data-csak]', 'button.mozgas']) expect((await szin(s))[0], s).not.toBe(kiemelt[0])
    })
  })
}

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
