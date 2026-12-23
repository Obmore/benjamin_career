import './style.css'
import { bongeszoTiltja, kapcsol, kikapcsolva } from './meres.ts'

// The counter's switch on the privacy page. The button only appears with script: without it nothing is counted.
const allapot = document.getElementById('meres-allapot')!
const gomb = document.getElementById('meres-gomb') as HTMLButtonElement

function frissit(): void {
  const ki = kikapcsolva()
  allapot.textContent = bongeszoTiltja()
    ? 'A böngésződ azt kéri, hogy ne mérjenek, ezért itt nem számolok semmit.'
    : ki
      ? 'Ezen az eszközön ki van kapcsolva.'
      : 'Ezen az eszközön be van kapcsolva.'
  gomb.textContent = ki ? 'Bekapcsolom' : 'Kikapcsolom'
  gomb.hidden = bongeszoTiltja()
}
gomb.addEventListener('click', () => {
  if (kapcsol(!kikapcsolva())) frissit()
  else allapot.textContent = 'A böngésződ nem engedi megjegyezni a választást. Kapcsold be benne a „Do Not Track” kérést, azt is figyelembe veszem.'
})
frissit()
