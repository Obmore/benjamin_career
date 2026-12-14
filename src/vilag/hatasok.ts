// The post-stack switches (ported from the earlier site engine). A switch is not a strength: the strengths are the look's numbers (nezet.ts);
// a switch says whether a pass runs, and `ero` scales the look's own number (1 = as the look says).

export type HatasNev = 'bloom' | 'szegely' | 'vignetta' | 'szemcse'

export interface HatasKapcsolo {
  be: boolean
  ero: number
}

export const HATASOK: readonly HatasNev[] = ['bloom', 'szegely', 'vignetta', 'szemcse']

export function hatasokMasolat(felulir?: Partial<Record<HatasNev, Partial<HatasKapcsolo>>>): Record<HatasNev, HatasKapcsolo> {
  const ki = {} as Record<HatasNev, HatasKapcsolo>
  for (const n of HATASOK) ki[n] = { be: true, ero: 1, ...felulir?.[n] }
  return ki
}
