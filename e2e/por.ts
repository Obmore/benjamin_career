import type { Page } from '@playwright/test'

/** Bright pixels of one canvas of the opening in the band between the buttons and the letter, where only the dust draws. Read inside a frame, after the page's own drawing. */
export function porFeny(page: Page, vaszon: string): Promise<number> {
  return page.locator(vaszon).evaluate((c: HTMLCanvasElement) => new Promise<number>((kesz) => requestAnimationFrame(() => {
    const o = c.getBoundingClientRect()
    const k = c.width / o.width
    const f = document.querySelector('.nyito-szoveg .gombok')!.getBoundingClientRect().bottom
    const a = document.querySelector('.level')!.getBoundingClientRect().top
    const m = new OffscreenCanvas(c.width, Math.round((a - f) * k)).getContext('2d')!
    m.drawImage(c, 0, -(f - o.top) * k)
    const d = m.getImageData(0, 0, m.canvas.width, m.canvas.height).data
    let n = 0
    for (let i = 3; i < d.length; i += 4) if (d[i] > 130) n++
    kesz(n)
  })))
}
