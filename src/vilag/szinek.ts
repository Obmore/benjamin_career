// The world's colours, read from the page's own CSS tokens as linear light (no colour literal lives in the world).
import type { V3 } from './matek.ts'

export interface Szinek {
  /** The signal pen (--jel). */
  toll: V3
  /** The hot pen (--jel-forro). */
  forro: V3
  /** The ground the scene clears to and the vignette fades to (--hatter). */
  hatter: V3
  /** The neutral structure colour (--halvany). */
  tinta: V3
  /** The paper of a light theme; this page is dark only, so the picture is never ink (`suly` 0). */
  papir: V3
  suly: number
}

const lin = (b: number): number => {
  const c = b / 255
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
}

/** Through a 1x1 canvas, so whatever the CSS says (hex, oklch) comes out as the screen's own sRGB bytes. */
export function szinekOlvas(gyoker: HTMLElement): Szinek {
  const px = document.createElement('canvas')
  px.width = px.height = 1
  const c2 = px.getContext('2d', { willReadFrequently: true })
  const el = document.createElement('i')
  el.style.display = 'none'
  gyoker.append(el)
  const olvas = (tok: string): [number, number, number] => {
    el.style.color = `var(${tok})`
    if (!c2) return [0, 0, 0]
    c2.clearRect(0, 0, 1, 1)
    c2.fillStyle = 'black'
    c2.fillStyle = getComputedStyle(el).color
    c2.fillRect(0, 0, 1, 1)
    const d = c2.getImageData(0, 0, 1, 1).data
    return [lin(d[0]), lin(d[1]), lin(d[2])]
  }
  const ki: Szinek = { toll: olvas('--jel'), forro: olvas('--jel-forro'), hatter: olvas('--hatter'), tinta: olvas('--halvany'), papir: olvas('--hatter'), suly: 0 }
  el.remove()
  return ki
}
