/* «La mecha»: el premio sube mientras arde y hay que plantarse antes de que explote.
   La parte sin página, para probarla. */
import type { Juego } from './tipos.ts';

/* La jugada es el premio de cada mecha. */
export interface Reto { mechas: number[] }
export type Jugada = number[];
type Puro = Pick<Juego<Reto, Jugada>, 'reto' | 'nota' | 'texto' | 'valida' | 'frase' | 'limite'>;

export const PAUSA = 2500;
export const MINIMA = 3000, MAXIMA = 14000;

/** Cada vez más deprisa. `s` en segundos. */
export const premio = (s: number) => Math.round(s + (s * s) / 4);

export const unaMecha = (azar: () => number) => Math.round(MINIMA + azar() * (MAXIMA - MINIMA));

/** Cuándo explota la mecha `i`, en milisegundos desde el principio. */
export const explota = (mechas: readonly number[], i: number) =>
  mechas.slice(0, i + 1).reduce((a, b) => a + b, i * PAUSA);

export interface Momento {
  /** La mecha que arde o, en la pausa y al final, la que acaba de explotar. */
  i: number;
  fase: 'arde' | 'pausa' | 'fin';
  /** Segundos que lleva (o que ha durado) y lo que vale. */
  s: number;
  premio: number;
  /** Cuándo cambia de fase. */
  cambia: number;
}

/** En qué está el juego a los `t` milisegundos. En el instante justo de la explosión, ya ha explotado. */
export function momento(mechas: readonly number[], t: number): Momento {
  let i = 0;
  while (i < mechas.length - 1 && t >= explota(mechas, i) + PAUSA) i++;
  const fin = explota(mechas, i), empieza = fin - mechas[i]!;
  const arde = t < fin;
  const s = arde ? Math.max(0, t - empieza) / 1000 : mechas[i]! / 1000;
  const fase = arde ? 'arde' : i === mechas.length - 1 ? 'fin' : 'pausa';
  return { i, fase, s, premio: premio(s), cambia: arde ? fin : fase === 'pausa' ? fin + PAUSA : Infinity };
}

/** Lo plantado tras un toque a los `t` milisegundos. Si no vale, devuelve el mismo array. */
export function plantar(mechas: readonly number[], plantado: (number | null)[], t: number): (number | null)[] {
  const m = momento(mechas, t);
  /* Con el premio a 0 no vale: quien sigue tocando de la mecha anterior se plantaría sin querer. */
  if (m.fase !== 'arde' || !m.premio || plantado[m.i] !== null) return plantado;
  return plantado.map((p, i) => (i === m.i ? m.premio : p));
}

/** Lo que se lleva de cada mecha a los `t` milisegundos; null si aún no se sabe. Con ayuda, la explosión deja un cuarto. */
export function ganado(mechas: readonly number[], plantado: (number | null)[], ayuda: boolean, t: number): (number | null)[] {
  return mechas.map((ms, i) => plantado[i] ?? (t < explota(mechas, i) ? null : ayuda ? Math.round(premio(ms / 1000) / 4) : 0));
}

export const suma = (v: (number | null)[]) => v.reduce<number>((a, b) => a + (b ?? 0), 0);

export const mecha: Puro = {
  reto: (azar) => ({ mechas: [unaMecha(azar), unaMecha(azar), unaMecha(azar)] }),
  nota: (j) => -suma(j),
  texto: (j) => `${suma(j)} (${j[0]}, ${j[1]} y ${j[2]})`,
  valida: (j): j is Jugada => Array.isArray(j) && j.length === 3
    && [0, 1, 2].every((i) => Number.isInteger(j[i]) && j[i] >= 0 && j[i] <= premio(MAXIMA / 1000)),
  frase: () => 'Plántate antes de que explote. Son tres mechas y se suman.',
  limite: (reto) => explota(reto.mechas, reto.mechas.length - 1) + 6000,
};
