import { expect, test, type Page } from '@playwright/test'

// The page side of the visit counter: which words it sends, and when it stays silent. The preview build sends them to /meres (vite.config.ts).
test.skip(process.env.ELES === '1', 'the live build has its own counter address')

async function hallgat(page: Page): Promise<string[]> {
  const szavak: string[] = []
  await page.route('**/meres', async (ut) => {
    szavak.push(ut.request().postData() ?? '')
    await ut.fulfill({ status: 204 })
  })
  return szavak
}
/** Playwright cannot hide a tab: this says it is hidden, or visible again. */
const rejt = (page: Page, rejtve: boolean): Promise<void> => page.evaluate((r) => {
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => r })
  document.dispatchEvent(new Event('visibilitychange'))
}, rejtve)

test('every part is counted once when it is read, the last one too', async ({ page }) => {
  const szavak = await hallgat(page)
  await page.goto('/')
  const reszek = ['nyito', 'munka', 'eset-01', 'eset-02', 'eset-03', 'eset-04', 'eset-05', 'palya', 'igy-dolgozom', 'kapcsolat']
  for (const id of [...reszek, 'palya']) {
    await page.evaluate((i) => document.querySelector(i === 'nyito' ? '.nyito-szoveg' : i === 'munka' ? '.munka' : `#${i}`)!.scrollIntoView({ behavior: 'instant', block: 'start' }), id)
    await expect.poll(() => szavak).toContain(`latta-${id}`)
  }
  expect([...szavak].sort()).toEqual(['nyitas', ...reszek.map((id) => `latta-${id}`)].sort())
})

test('jumping to the contact does not count what flew past; clicks count once', async ({ page }) => {
  const szavak = await hallgat(page)
  await page.goto('/')
  await expect.poll(() => szavak).toContain('latta-nyito')
  const gomb = page.locator('.nyito-szoveg a[data-cv]')
  await gomb.click()
  await expect.poll(() => szavak).toContain('latta-kapcsolat')
  await gomb.click()
  expect(szavak).not.toContain('latta-eset-03')
  expect(szavak.filter((s) => s.startsWith('katt-'))).toEqual(['katt-cv-gomb'])
})

test('leaving names the last part seen, and coming back takes it back', async ({ page }) => {
  const szavak = await hallgat(page)
  await page.goto('/#palya')
  await expect.poll(() => szavak).toContain('latta-palya')
  await rejt(page, true)
  await rejt(page, false)
  await rejt(page, true)
  await expect.poll(() => szavak.slice(-3)).toEqual(['ki-palya', 'vissza-palya', 'ki-palya'])
})

test('going on to the AI example is a click, not a drop-out', async ({ page }) => {
  const szavak = await hallgat(page)
  await page.goto('/#eset-02')
  await expect.poll(() => szavak).toContain('latta-eset-02')
  await page.locator('#eset-02').getByRole('link', { name: 'A teljes mérés' }).click()
  await page.waitForURL('**/ajanlatkeres/#meres')
  await expect.poll(() => szavak).toContain('katt-ai-pelda')
  expect(szavak.filter((s) => s.startsWith('ki-'))).toEqual([])
})

test('the switch on the privacy page stops the counting, and starts it again', async ({ page, context }) => {
  const szavak = await hallgat(page)
  await page.goto('/adatvedelem/')
  await page.getByRole('button', { name: 'Kikapcsolom' }).click()
  await expect(page.locator('#meres-allapot')).toHaveText('Ezen az eszközön ki van kapcsolva.')
  await page.goto('/')
  await page.waitForTimeout(1500)
  expect(szavak).toEqual([])
  await page.goto('/adatvedelem/')
  await page.getByRole('button', { name: 'Bekapcsolom' }).click()
  await page.goto('/')
  await expect.poll(() => szavak).toContain('nyitas')
  expect(await context.cookies()).toEqual([])
})

test('a browser that asks not to be tracked is not counted', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'globalPrivacyControl', { get: () => true }))
  const szavak = await hallgat(page)
  await page.goto('/')
  await page.waitForTimeout(1500)
  expect(szavak).toEqual([])
})
