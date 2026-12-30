// The two virtual modules of vite.config.ts: the AI example's own checks and its recorded case.
declare module 'virtual:ellenorzo' {
  import type { Sor, Termek, Valtozasok } from 'virtual:eset'
  export function edit(lines: Sor[], changes: Valtozasok, products: Record<string, Termek>, discount: number, lang: 'hu'): Sor[]
  export function draft(lines: Sor[], products: Record<string, Termek>, discount: number, lang: 'hu'): string
  export function money(amount: number, lang: 'hu'): string
  export function netPrice(listPrice: number, quantity: number, discount: number): number
  export function count(quantity: number, lang: 'hu'): string
}
declare module 'virtual:eset' {
  export interface Termek { name: string; unit: string; price: number; stock: number; pack: number; lead_days: number }
  export interface Sor {
    what: string
    words: string
    sku: string | null
    quantity: number | null
    unit: string
    status: 'ok' | 'ask' | 'person'
    net: number | null
    options: string[]
    findings: { rule: string; text: string }[]
  }
  export type Valtozasok = Record<number, { quantity?: number | null; sku?: string }>
  const eset: { lines: Sor[]; products: Record<string, Termek>; discount: number; run: { seconds: number } }
  export default eset
}
