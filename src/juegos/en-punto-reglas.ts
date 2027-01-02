/* «En punto»: parar el reloj justo en los segundos pedidos. La parte sin página, para probarla. */
import type { Juego } from './tipos.ts';

/* El reto es un número de segundos y la jugada, los milisegundos que ha tardado en pararlo. */
type Puro = Pick<Juego<number, number>, 'reto' | 'nota' | 'texto' | 'valida' | 'frase' | 'limite' | 'voz'>
  & { nula(ms: number, reto: number): boolean };

/* La primera vez, 10. Después se turnan impares y pares: así nunca sale dos veces seguidas el
   mismo sin tener que recordar el anterior. */
const IMPARES = [5, 7, 9, 11, 13, 15], PARES = [6, 8, 10, 12, 14];

export const segundos = (ms: number) => (ms / 1000).toFixed(2).replace('.', ',');

/** A los cuántos segundos se esconde el reloj. Con ayuda, más tarde (a 3 del final en los retos cortos). */
export function seEsconde(reto: number, ayuda: boolean): number {
  const normal = Math.min(3, reto - 3);
  return ayuda ? Math.min(7, Math.max(reto - 3, normal + 1)) : normal;
}

/** Sin pararlo, se acaba solo a los 3 s de pasarse. */
export const topeMs = (reto: number) => reto * 1000 + 3000;

/* Pasarse no vale. En centésimas, como se enseña: clavarlo no es pasarse. */
const pasado = (ms: number, reto: number) => Math.round(ms / 10) > reto * 100;

export const enPunto: Puro = {
  reto(azar, vez) {
    if (vez === 0) return 10;
    const de = vez % 2 ? IMPARES : PARES;
    return de[Math.min(de.length - 1, Math.floor(azar() * de.length))]!;
  },
  /* En centésimas, como se enseña: dos tiempos que se ven igual de lejos empatan. */
  nota: (ms, reto) => Math.abs(Math.round(ms / 10) - reto * 100),
  nula: pasado,
  texto: (ms, reto) => `${pasado(ms, reto) ? 'Se pasa: ' : ''}${segundos(ms)} segundos`,
  valida: (j): j is number => typeof j === 'number' && j > 0 && j <= topeMs(Math.max(...IMPARES)),
  voz: (reto) => `en-punto-${reto}`,
  frase: (reto) => `Para el reloj en ${reto} segundos justos. Si te pasas, no vale. A los ${seEsconde(reto, false)} se esconde.`,
  /* Un margen sobre el tope para que llegue lo que mandan los móviles. */
  limite: (reto) => topeMs(reto) + 3000,
};
