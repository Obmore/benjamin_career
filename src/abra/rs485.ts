// What a message looks like on the wire: bytes, their checksum, and the bits a UART sends (start bit, eight data bits from the lowest, stop bit).

/** CRC-16/MODBUS, low byte first, as it is usually sent on RS485. */
export function crc16(adat: readonly number[]): [number, number] {
  let c = 0xffff
  for (const b of adat) {
    c ^= b
    for (let i = 0; i < 8; i++) c = c & 1 ? (c >> 1) ^ 0xa001 : c >> 1
  }
  return [c & 0xff, c >> 8]
}
export const uzenet = (...adat: number[]): number[] => [...adat, ...crc16(adat)]
export const bitek = (bajtok: readonly number[]): number[] => bajtok.flatMap((b) => [0, ...Array.from({ length: 8 }, (_, i) => (b >> i) & 1), 1])
export const hexa = (b: number): string => b.toString(16).toUpperCase().padStart(2, '0')
/** The two wires as SVG paths, one unit wide for each bit. A mark (1) holds A below B. */
export function jelalak(b: readonly number[], fent: number, lent: number): { a: string; b: string } {
  const vonal = (magas: (x: number) => boolean): string => b.map((x, i) => `${i ? 'L' : 'M'}${i} ${magas(x) ? fent : lent}L${i + 1} ${magas(x) ? fent : lent}`).join('')
  return { a: vonal((x) => x === 0), b: vonal((x) => x === 1) }
}
