// The clean line of the opening's signal: 480 samples of a drawn waveform (a ringing burst with an overtone and a little fixed noise).
// It is a drawing, not a measurement; the same numbers on every visit (a fixed integer sequence, no randomness). Pure.

export const JEL_MINTAK: readonly number[] = (() => {
  const n = 480
  const ki: number[] = []
  let x = 7
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1)
    x = (x * 1664525 + 1013904223) % 4294967296
    const zaj = (x / 4294967296 - 0.5) * 0.16
    const burkolo = Math.exp(-(((u - 0.55) * 2.6) ** 2))
    ki.push(Math.sin(2 * Math.PI * 13 * u) * burkolo * 0.75 + Math.sin(2 * Math.PI * 31 * u + 1) * 0.22 * burkolo + zaj)
  }
  return ki
})()
