import { expect, test, type Page } from '@playwright/test'
import { fotonok, hibas, titkosResz } from '../src/abra/bb84.ts'
import { bitek, crc16, jelalak } from '../src/abra/rs485.ts'

// The opening's working example and the cases' pictures: what a visitor does, and that the numbers are true.

const mennyiseg = (page: Page, nev: string) => page.getByRole('textbox', { name: nev })

test('the visitor settles the three points and gets the reply the program put together', async ({ page, isMobile }) => {
  const kifele: string[] = []
  page.on('request', (r) => { if (!r.url().startsWith('http://localhost') || r.method() !== 'GET') kifele.push(r.url()) })
  await page.route('**/meres', (r) => r.abort())
  await page.goto('/')
  const sor = (n: number) => page.locator('.tetel').nth(n)
  const gomb = page.locator('.dontes > button')
  await expect(gomb).toHaveText('Még 3 döntés')
  // Asking too early leads to the first open point.
  await gomb.click()
  await expect(page.locator('[data-kerdez]')).toBeFocused()

  await mennyiseg(page, 'Mennyiség, Sorkapocs, 10 mm²').fill('74')
  await expect(sor(3)).toContainText('Csak 25 db-os csomagban van')
  await mennyiseg(page, 'Mennyiség, Sorkapocs, 10 mm²').fill('75')
  await expect(sor(3)).toContainText('75 db, nettó 27 720 Ft')
  await expect(sor(3)).not.toHaveClass(/all/)
  await page.getByRole('button', { name: 'csak 6' }).click()
  await expect(sor(2)).toContainText('10 helyett 6 db, nettó 27 931 Ft')
  await expect(sor(2)).toContainText('Te döntötted el')
  await page.locator('[data-kerdez]').click()
  const magas = () => page.locator('.dontes').evaluate((e) => e.getBoundingClientRect().height)
  const elotte = await magas()
  await gomb.click()
  const valasz = page.getByRole('region', { name: 'A válasz tervezete' })
  // 162 800 Ft for what already matched, and the two lines settled here.
  await expect(valasz).toContainText('Összesen nettó 218 451 Ft')
  await expect(valasz).toContainText('Kérjük, írja meg a pólusszámot és a tekercsfeszültséget.')
  // The reply says where it differs from the request, and why.
  await expect(valasz).toContainText('10 db-ot kértek, de készleten csak 6 db van.')
  await expect(valasz).toContainText('60 db-ot kértek, de csak 25 db-os csomagban van.')
  await expect(page.locator('.osszegzes')).toHaveText('25 másodperc gépi munka és a te három döntésed.')
  if (!isMobile) expect(await magas()).toBeCloseTo(elotte, 0)
  // All of it can be read without scrolling inside.
  expect(await valasz.evaluate((e) => e.scrollHeight - e.clientHeight)).toBeLessThanOrEqual(0)
  await gomb.click()
  await expect(gomb).toHaveText('Még 3 döntés')
  await expect(page.locator('#gep-hir')).toHaveText('A példa újra az elején áll.')
  await expect(page.locator('.osszegzes')).toBeHidden()
  await expect(sor(3)).toHaveClass(/all/)
  expect(kifele.filter((u) => !u.endsWith('/meres'))).toEqual([])
})

test('a product can be chosen in place of the question, and nonsense stops the line', async ({ page }) => {
  await page.goto('/')
  await page.locator('#termek').selectOption('MV-K18-24')
  await expect(page.locator('.tetel').nth(1)).toContainText('Te döntötted el')
  await expect(page.locator('.tetel').nth(1)).toContainText('2 db, nettó 22 704 Ft')
  await mennyiseg(page, 'Mennyiség, Sorkapocs, 10 mm²').fill('sok')
  await expect(page.locator('.tetel').nth(3)).toContainText('Ide darabszám kell')
  await page.locator('#termek').selectOption('MV-K218-110VDC')
  await expect(page.locator('.tetel').nth(1)).toContainText('Nincs készleten')
  await expect(page.locator('.tetel').nth(1)).toContainText('15 munkanap')
})

test('a decision keeps the check as high as it was, and a chosen key stays on', async ({ page }) => {
  await page.goto('/')
  const magas = () => page.locator('.munka').evaluate((e) => e.getBoundingClientRect().height)
  const elotte = await magas()
  for (const s of ['[data-kerdez]', '[data-reszben]', '[data-jo]']) {
    await page.locator(s).click()
    await expect(page.locator(s)).toHaveAttribute('aria-pressed', 'true')
    expect(Math.abs((await magas()) - elotte), s).toBeLessThan(1)
  }
})

test('the approval moves nothing below the opening, at any desktop width', async ({ page, isMobile }) => {
  test.skip(isMobile, 'the widths are set here')
  for (const width of [1280, 1366, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/')
    for (const s of ['[data-kerdez]', '[data-reszben]', '[data-jo]']) await page.locator(s).click()
    const eset = () => page.locator('#eset-01').evaluate((e) => e.getBoundingClientRect().top + scrollY)
    const elotte = await eset()
    await page.locator('.dontes > button').click()
    await expect(page.locator('.valasz')).toBeVisible()
    expect(Math.abs((await eset()) - elotte), `at ${width} px`).toBeLessThan(1)
    expect(await page.locator('.valasz').evaluate((e) => e.scrollHeight - e.clientHeight), `at ${width} px`).toBeLessThanOrEqual(0)
  }
})

test('the example goes on where it can be seen: at the summary, then at the first question', async ({ page }) => {
  await page.goto('/')
  const gomb = page.locator('.dontes > button')
  for (const s of ['[data-kerdez]', '[data-reszben]', '[data-jo]']) await page.locator(s).click()
  await gomb.click()
  await expect(page.locator('.osszegzes')).toBeInViewport({ ratio: 1 })
  await gomb.click()
  await expect(page.locator('[data-kerdez]')).toBeFocused()
  await expect(page.locator('[data-kerdez]')).toBeInViewport({ ratio: 1 })
})

test('approving while the page still glides to the approval shows the summary all the same', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('#zaj')).toBeAttached()
  for (const ms of [0, 40, 80, 120, 180, 260]) {
    await page.locator('[data-kerdez]').click()
    await page.locator('[data-reszben]').click()
    await page.evaluate(async (ido) => {
      const jo = document.querySelector<HTMLElement>('[data-jo]')!
      jo.scrollIntoView({ block: 'end', behavior: 'instant' })
      await new Promise(requestAnimationFrame)
      jo.click()
      await new Promise((kesz) => setTimeout(kesz, ido))
      document.querySelector<HTMLElement>('.dontes > button')!.click()
    }, ms)
    await page.waitForTimeout(700)
    const hol = await page.evaluate(() => {
      const r = document.querySelector('.osszegzes')!.getBoundingClientRect()
      return { felul: r.top - document.querySelector('.fej')!.getBoundingClientRect().bottom, alul: innerHeight - r.bottom }
    })
    expect(hol.felul, `after ${ms} ms, under the header`).toBeGreaterThanOrEqual(0)
    expect(hol.alul, `after ${ms} ms, over the bottom edge`).toBeGreaterThanOrEqual(0)
    await page.locator('.dontes > button').click()
    await expect(page.locator('[data-kerdez]')).toBeFocused()
  }
})

test('a product chosen for the check does not rename it', async ({ page }) => {
  await page.goto('/')
  await page.locator('#termek').selectOption('MV-K18-24')
  await expect(page.locator('.tetel').nth(1).locator('b')).toHaveText('Mágneskapcsoló, 18 A')
})

test('the missing pieces can follow later, and a change after the approval opens the decision again', async ({ page, isMobile }) => {
  await page.goto('/')
  await page.getByRole('button', { name: '6 most, 4 később' }).click()
  // 10 pieces at 5290 Ft less 12%.
  await expect(page.locator('.tetel').nth(2)).toContainText('10 db két részben, nettó 46 552 Ft')
  await page.getByRole('button', { name: 'Mennyiség, Sorkapocs, 10 mm²: több' }).click()
  await expect(page.locator('.tetel').nth(3)).toContainText('60 helyett 75 db')
  await page.locator('[data-kerdez]').click()
  const gomb = page.locator('.dontes > button')
  await gomb.click()
  await expect(page.getByRole('region', { name: 'A válasz tervezete' })).toContainText('Ebből 6 db készleten van, a többi 4 db 5 munkanap.')
  if (!isMobile) return // on a wide screen the controls are gone until "Újrakezdem"
  await mennyiseg(page, 'Mennyiség, Sorkapocs, 10 mm²').fill('99')
  await expect(gomb).toHaveText('Még 1 döntés')
  await expect(page.locator('.valasz')).toBeHidden()
})

test('a number that is not in the data does not leave', async ({ page }) => {
  await page.goto('/')
  const abra = page.locator('#abra-forras')
  await abra.locator('input').fill('48,1')
  await expect(abra.locator('.itelet')).toContainText('nincs az adatokban')
  await expect(abra.locator('.kotes > path')).not.toHaveAttribute('d')
  await abra.locator('input').fill('')
  await expect(abra.locator('.itelet')).toHaveText('Megállt. Nincs szám a válaszban.')
  await abra.locator('input').fill('39.6')
  // A true number of another day is still a false answer.
  await expect(abra.locator('.itelet')).toHaveText('Megállt. Ez a keddi adat, a válasz pedig szerdát ír.')
  await expect(abra.locator('.itelet')).toHaveClass(/all/)
  await expect(abra.locator('.kotes > path')).toHaveAttribute('d', /^M/)
  // A column writes its own number into the answer.
  await abra.getByRole('button', { name: /péntek/ }).click()
  await expect(abra.locator('input')).toHaveValue('37,9')
  await expect(abra.locator('.itelet')).toContainText('pénteki adat')
})

test('the dots of the measurement are the table of the example page', async ({ page, isMobile }) => {
  await page.goto('/ajanlatkeres/')
  const tabla = await page.locator('#meres tbody tr').evaluateAll((sorok) => sorok.slice(0, 4).map((s) => [...s.querySelectorAll('td')].slice(1).map((c) => (c.querySelector('small') ?? c).textContent!)))
  await page.goto('/')
  const abra = page.locator('#abra-meres')
  await expect(abra.locator('.allasok b')).toHaveText(['0/4', '4/4'])
  if (isMobile) return expect(abra.locator('.pontsorok')).toBeHidden()
  for (const m of [0, 1]) {
    // The table has the single instruction in every second column.
    const [nema, tetel, csapda, tiszta] = tabla.map((sor) => sor[m * 2])
    const lattuk = (await abra.locator('.mert b').allTextContents()).filter((_, i) => i % 2 === m)
    // The page counts the clean letters that stopped, the picture the ones that went through, like its dots.
    const [allt, ossz] = tiszta.split('/').map(Number)
    expect(lattuk).toEqual([tetel, csapda, `${ossz - allt}/${ossz}`, nema])
    const elso = abra.locator('.pontsorok li').first().locator('.mert').nth(m)
    const [jo, mind] = tetel.split('/').map(Number)
    await expect(elso.locator('.pontok i')).toHaveCount(mind)
    await expect(elso.locator('.hiba')).toHaveCount(mind - jo)
  }
})

test('a card opens the lock and leaves an event, a second one brings the scooter back', async ({ page }) => {
  await page.goto('/')
  const hely = page.locator('.hely').nth(1)
  await expect(page.getByRole('button', { name: /^Kiveszem\s+2\. hely$/ })).toBeVisible()
  const esemenyek = page.getByRole('log', { name: 'Események' }).locator('li')
  await page.locator('[data-hely="2"]').click()
  await expect(esemenyek.first()).toContainText('2. hely, kiadva')
  await expect(hely).not.toHaveClass(/bent/)
  await page.locator('[data-hely="2"]').click()
  await expect(esemenyek.first()).toContainText('2. hely, visszavéve')
  await expect(hely).toHaveClass(/bent/)
  // The messages stay: each can be looked at again, on its own wire.
  const jel = page.locator('.jelek .a')
  const utasitas = await jel.getAttribute('d')
  await page.getByRole('button', { name: '1. kérdés' }).click()
  await expect(page.locator('.irany')).toHaveText('A vezérlő sorban kérdez: 2. hely, van kártya?')
  expect(await jel.getAttribute('d')).not.toBe(utasitas)
})

test('the whole place takes the card, not only its key', async ({ page }) => {
  await page.goto('/')
  await page.locator('.hely svg').first().scrollIntoViewIfNeeded()
  const d = (await page.locator('.hely > svg').first().boundingBox())!
  // The reader, where the title sends the visitor.
  await page.mouse.click(d.x + d.width * 0.9, d.y + d.height * 0.38)
  await expect(page.locator('.hely').first()).not.toHaveClass(/bent/)
  await expect(page.locator('[data-hely="1"]')).toContainText('Leadom')
})

test('cards touched in a hurry all get their turn, in order', async ({ page, isMobile }) => {
  await page.goto('/')
  const helyek = isMobile ? [1, 3, 2] : [1, 5, 2, 4]
  for (const n of helyek) await page.locator(`[data-hely="${n}"]`).click()
  await expect(page.locator('.irany')).toHaveText(/^Az 1\. hely válaszol/)
  const esemenyek = page.getByRole('log', { name: 'Események' }).locator('li')
  await expect(esemenyek).toHaveCount(helyek.length, { timeout: 16_000 })
  expect((await esemenyek.allTextContents()).map((s) => Number(/(\d)\. hely/.exec(s)![1])).reverse()).toEqual(helyek)
})

test('a place that waits for its turn takes no second card, and its key stays clear of the line behind it', async ({ page }) => {
  await page.goto('/')
  const kulcs = page.locator('[data-hely="1"]')
  await kulcs.click()
  await expect(kulcs).toHaveAttribute('aria-disabled', 'true')
  await kulcs.click({ force: true })
  await expect(page.locator('.irany')).toContainText('Bármelyik üzenetet visszanézheted.')
  await expect(page.getByRole('log', { name: 'Események' }).locator('li')).toHaveCount(1)
  for (const width of [320, 360, 390, 701, 1280]) {
    await page.setViewportSize({ width, height: 850 })
    const hezag = await page.locator('.hely').first().evaluate((h) => {
      const r = h.getBoundingClientRect()
      return r.left + r.width * 0.907 - 2.5 - h.querySelector('.nyomo')!.getBoundingClientRect().right
    })
    expect(hezag, `at ${width} px`).toBeGreaterThan(4)
  }
})

test('scrolling with a finger on the slider leaves the noise as it was', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'a finger scrolls, a mouse does not')
  await page.goto('/')
  const zaj = page.locator('#zaj')
  await zaj.scrollIntoViewIfNeeded()
  const d = (await zaj.boundingBox())!
  const c = await page.context().newCDPSession(page)
  const x = d.x + d.width * 0.7
  const y = d.y + d.height / 2
  const kezd = await page.evaluate(() => scrollY)
  await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
  for (let i = 1; i <= 12; i++) await c.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y - i * 15 }] })
  await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(kezd + 50)
  await expect(zaj).toHaveValue('8')
})

test('the wire carries a true checksum and true bits', () => {
  // The published check value of CRC-16/MODBUS for "123456789" is 4B37.
  expect(crc16([...'123456789'].map((c) => c.charCodeAt(0)))).toEqual([0x37, 0x4b])
  expect(bitek([0x03])).toEqual([0, 1, 1, 0, 0, 0, 0, 0, 0, 1])
  const { a, b } = jelalak([0, 1], 6, 34)
  expect(a).toBe('M0 6L1 6L1 34L2 34')
  expect(b).toBe('M0 34L1 34L1 6L2 6')
})

test('the key simulation agrees with the textbook', () => {
  const f = fotonok(200_000).filter((x) => x.egyezik)
  const q = (zaj: number, kem: boolean): number => f.filter((x) => hibas(x, zaj, kem)).length / f.length
  expect(q(0, false)).toBe(0)
  expect(q(0.2, false)).toBeCloseTo(0.1, 2)
  expect(q(0, true)).toBeCloseTo(0.25, 2)
  expect(q(0.4, true)).toBeCloseTo(0.25 * 0.6 + 0.2, 2)
  expect(titkosResz(0)).toBe(1)
  expect(titkosResz(0.109)).toBeGreaterThan(0)
  expect(titkosResz(0.111)).toBe(0)
})

test('the slider and the listener end the key', async ({ page }) => {
  await page.goto('/')
  const abra = page.locator('#abra-kulcs')
  await expect(abra.locator('.itelet')).toContainText('Van titkos kulcs')
  await abra.getByLabel('Zaj a vonalon').press('End')
  await expect(abra.locator('.hossz')).toHaveText('0')
  await abra.getByLabel('Zaj a vonalon').press('Home')
  await expect(abra.locator('.qber')).toHaveText('0,0%')
  await abra.getByLabel('Valaki lehallgatja a vonalat').check()
  await expect(abra.locator('.itelet')).toContainText('leleplezi magát')
})

test('pressing on a number and typing replaces it', async ({ page }) => {
  await page.goto('/')
  for (const mezo of [page.locator('#abra-forras input'), page.locator('[id^=db-]')]) {
    await mezo.click()
    await page.keyboard.type('40')
    await expect(mezo).toHaveValue('40')
  }
  // The key offers the pack that fits what was typed, as the check says.
  await expect(page.locator('.tetel').nth(3)).toContainText('A következő mennyiség: 50.')
  await page.getByRole('button', { name: 'legyen 50' }).click()
  await expect(page.locator('.tetel').nth(3)).toContainText('60 helyett 50 db')
  await expect(page.locator('[data-jo]')).toHaveAttribute('aria-pressed', 'true')
})

test('after the last decision the approval is in sight', async ({ page }) => {
  await page.goto('/')
  for (const s of ['[data-kerdez]', '[data-reszben]', '[data-jo]']) await page.locator(s).click()
  await expect(page.locator('.dontes > button')).toBeInViewport({ ratio: 1 })
})
