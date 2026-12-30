import { expect, test, type Page } from '@playwright/test'
import { porFeny } from './por.ts'

test('the first screen has real text at once, without JavaScript', async ({ browser }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false })
  const page = await ctx.newPage()
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toContainText('AI-ra bízom')
  // The stylesheet is a <link>, so the page keeps its look with no script.
  const hatter = await page.evaluate(() => getComputedStyle(document.body).backgroundColor)
  expect(hatter).not.toBe('rgba(0, 0, 0, 0)')
  await ctx.close()
})

test('no phone link, no downloadable CV; the CV request is an e-mail', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('a[href^="tel:"]')).toHaveCount(0)
  // The only PDF linked is the SoftCOM 2025 programme, on the conference's own site.
  await expect(page.locator('a[href$=".pdf"]:not([href^="https://2025.softcom.fesb.unist.hr/"]), a[download]')).toHaveCount(0)
  const cv = page.locator('[data-cv]').first()
  await expect(cv).toHaveText(/CV-t kérek/)
})

test('the CV request goes to the cv@ address, shown as text too, and the current jobs stay generic', async ({ page }) => {
  await page.goto('/')
  const gomb = page.locator('.kapcsolat a[data-cv]')
  await expect(gomb).toHaveAttribute('href', 'mailto:cv@ottbenjamin.hu?subject=CV-k%C3%A9r%C3%A9s&body=C%C3%A9g%3A%0D%0APoz%C3%ADci%C3%B3%3A%0D%0AHelysz%C3%ADn%3A%0D%0A')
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
  // The cases' pictures can still move, so the switch stays.
  await expect(page.locator('button.mozgas')).toBeEnabled()
})

test('the example on the opening is the example page\'s incomplete request, word for word', async ({ page: elo, browser }) => {
  await elo.goto('/ajanlatkeres/')
  const { eset, t } = await elo.evaluate(() => {
    const { cases, t } = JSON.parse(document.getElementById('data')!.textContent!)
    return { eset: cases.find((c: { id: string }) => c.id === 'hianyos'), t }
  })
  // Without a script the page shows the recorded state; what the visitor can do with it is in abrak.spec.ts.
  const ctx = await browser.newContext({ javaScriptEnabled: false })
  const page = await ctx.newPage()
  await page.goto('/')
  const sima = (s: string): string => s.replace(/\s+/g, ' ').trim()
  expect(sima(await page.locator('.level').innerText())).toContain(sima(eset.letter.body))
  // Matching neighbours share one row with their sum; every line that stopped has its own row, with the program's own reason.
  type Sor = { what: string; words: string; status: string; net: number; findings: { rule: string; text: string }[] }
  const csoportok: Sor[][] = []
  for (const sor of eset.lines as Sor[]) {
    const utolso = csoportok.at(-1)
    if (sor.status === 'ok' && utolso?.[0].status === 'ok') utolso.push(sor)
    else csoportok.push([sor])
  }
  const tetelek = page.locator('.tetel')
  await expect(tetelek).toHaveCount(csoportok.length)
  const kerdesek = page.locator('.kerdes')
  let megallt = 0
  for (const [i, sorok] of csoportok.entries()) {
    const tetel = tetelek.nth(i)
    const jel = sima(await page.locator('.level mark').nth(i).innerText())
    for (const sor of sorok) expect(jel).toContain(sor.words)
    if (sorok[0].status === 'ok') {
      const ossz = String(sorok.reduce((o, s) => o + s.net, 0)).replace(/\B(?=(\d{3})+$)/g, ' ')
      await expect(tetel).toHaveClass('tetel rendben')
      await expect(tetel.locator('i')).toHaveText(t.ok)
      const nev = (await tetel.locator('b').innerText()).toLowerCase()
      for (const sor of sorok) expect(nev).toContain(sor.what.split(',')[0].toLowerCase())
      await expect(tetel.locator('span')).toHaveText(`${sorok.length} tétel, nettó ${ossz} Ft`)
    } else {
      await expect(tetel).toHaveClass('tetel all')
      await expect(tetel.locator('b')).toHaveText(sorok[0].what)
      await expect(tetel.locator('span')).toHaveText(sorok[0].findings[0].text)
      await expect(tetel.locator('i')).toHaveText(t[sorok[0].status])
      const kerdes = t[`q_${sorok[0].findings[0].rule}`].replace('{what}', sorok[0].what)
      expect(sima(await kerdesek.nth(megallt++).innerText())).toBe(kerdes)
    }
  }
  await expect(kerdesek).toHaveCount(megallt)
  await expect(page.locator('.dontes p')).toHaveText(`${megallt} pont vár rád`)
  await ctx.close()
  // The link opens this same case on the example page.
  await elo.goto('/')
  await elo.getByRole('link', { name: 'Mind a hat eset' }).click()
  await expect(elo).toHaveURL(/\/ajanlatkeres\/#hianyos$/)
  await expect(elo.getByText(eset.title).first()).toBeVisible()
  await expect(elo.getByText(eset.lines[2].findings[0].text).first()).toBeVisible()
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
        return r.width > 0 && r.height > 0 && !e.closest('.hallhato, .sin') && (r.right > w + 0.5 || (r.left < -0.5 && !e.matches('.ugras')))
      })
      return [document.documentElement.scrollWidth - w, ...tul.map((e) => e.className || e.tagName)]
    })
    expect(kilog, `at ${width} px`).toEqual([0])
    // The example ends where the header's key ends, so its columns fit.
    if (width >= 1280) {
      const [doboz, gomb] = await page.evaluate(() => ['.dontes', '.fej-gomb'].map((s) => document.querySelector(s)!.getBoundingClientRect().right))
      expect(doboz, `the example's right edge at ${width} px`).toBeLessThanOrEqual(gomb + 0.5)
    }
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

test('the header shows which part is being read', async ({ page, isMobile }) => {
  test.skip(isMobile, 'on a phone the menu is closed while reading')
  await page.goto('/')
  await expect(page.locator('.menu a[aria-current]')).toHaveCount(0)
  await page.locator('#palya').evaluate((e) => e.scrollIntoView({ behavior: 'instant' }))
  await expect(page.locator('.menu a[aria-current]')).toHaveText(['Pálya'])
  // The last part is too short to reach the reading line.
  await page.evaluate(() => scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }))
  await expect(page.locator('.menu a[aria-current]')).toHaveText(['Kapcsolat'])
})

test('the address can be copied', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto('/')
  await page.getByRole('button', { name: 'Kimásolom' }).click()
  await expect(page.locator('.masol')).toHaveText('Kimásolva')
  // The result is read out from its own place, and the label's return is not.
  const hir = page.locator('.masol + [role=status]')
  await expect(hir).toHaveText('Kimásolva')
  await expect(page.locator('.masol')).toHaveText('Kimásolom')
  await expect(hir).toBeEmpty()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('cv@ottbenjamin.hu')
})

test('the keys of the header can be reached without the page moving away', async ({ page, isMobile }) => {
  await page.goto('/')
  // The pictures are in place: from here on nothing grows above.
  await expect(page.locator('#zaj')).toBeAttached()
  await page.evaluate(() => scrollTo({ top: 3000, behavior: 'instant' }))
  await page.locator('.nev').focus()
  if (!isMobile) await page.keyboard.press('Tab')
  expect(await page.evaluate(() => scrollY)).toBe(3000)
})

test("with the visitor's switch off the page jumps instead of gliding", async ({ page }) => {
  await page.goto('/')
  const gordul = () => page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior)
  expect(await gordul()).toBe('smooth')
  await page.locator('button.mozgas').click()
  expect(await gordul()).toBe('auto')
})
