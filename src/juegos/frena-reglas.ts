/* «Frena»: el coche arranca solo y hay que pararlo lo más cerca posible del barranco.
   La parte sin página, para probarla. */
import type { Juego } from './tipos.ts';

/** Velocidad en m/s, derrape en m y distancia al borde de cada intento. */
export interface Reto { v: number; s: number; salidas: number[] }
/** Centímetros hasta el borde en cada intento; null: al barranco. */
export type Jugada = (number | null)[];
type Puro = Pick<Juego<Reto, Jugada>, 'reto' | 'nota' | 'texto' | 'nula' | 'valida' | 'frase' | 'limite'>;

/** El borde, en metros desde la izquierda; lo que se ve son 40. */
export const BORDE = 36, ANCHO = 40;
export const ARRANCA = 600, SIGUIENTE = 1400;
export const TOPE = 3400;
export const SUELOS: Record<number, 'seco' | 'mojado' | 'hielo'> = { 3: 'seco', 5: 'mojado', 7: 'hielo' };

export const velocidad = (reto: Reto, ayuda: boolean) => reto.v * (ayuda ? 0.65 : 1);
/** Con ayuda, frenar cuando el morro pisa la raya deja a 1 m. En metros desde la izquierda. */
export const raya = (reto: Reto) => BORDE - reto.s - 1;

/**
 * Un intento frenando `freno` ms después de arrancar (null: sin frenar). `cm` es lo que queda y
 * `fin`, cuándo para o cae, en ms desde que arranca.
 */
export function frenada(d: number, v: number, s: number, freno: number | null): { cm: number | null; fin: number } {
  if (freno === null || (v * freno) / 1000 >= d) return { cm: null, fin: (d / v) * 1000 };
  const dura = (2 * s) / v;
  const queda = d - (v * freno) / 1000;
  const cm = Math.round((queda - s) * 100) || 0;
  if (cm >= 0) return { cm, fin: freno + dura * 1000 };
  /* Se sale derrapando: el instante en que el morro llega al borde. */
  return { cm: null, fin: freno + dura * (1 - Math.sqrt(1 - queda / s)) * 1000 };
}

/** Metros recorridos a los `t` ms de arrancar. */
export function avance(v: number, s: number, freno: number | null, t: number): number {
  if (t <= 0) return 0;
  if (freno === null || t <= freno) return (v * t) / 1000;
  const dura = (2 * s) / v;
  const u = Math.min((t - freno) / 1000, dura);
  return (v * freno) / 1000 + v * u - (v * u * u) / (2 * dura);
}

export interface Momento {
  /** El intento en curso (al final, el último) y los ms que lleva, contando la espera del arranque. */
  i: number;
  u: number;
  acabado: boolean;
}

const dura = (reto: Reto, ayuda: boolean, i: number, freno: number | null) =>
  ARRANCA + frenada(reto.salidas[i]!, velocidad(reto, ayuda), reto.s, freno).fin + SIGUIENTE;

/** En qué intento se está a los `t` ms del principio, según lo frenado en cada uno. */
export function momento(reto: Reto, ayuda: boolean, frenadas: (number | null)[], t: number): Momento {
  let i = 0, u = Math.max(0, t);
  for (;;) {
    const d = dura(reto, ayuda, i, frenadas[i] ?? null);
    if (u < d) return { i, u, acabado: false };
    if (i === reto.salidas.length - 1) return { i, u: d, acabado: true };
    u -= d;
    i++;
  }
}

/** Cuándo se acaba todo. */
export const total = (reto: Reto, ayuda: boolean, frenadas: (number | null)[]) =>
  reto.salidas.reduce((a, _, i) => a + dura(reto, ayuda, i, frenadas[i] ?? null), 0);

/** Lo frenado tras tocar a los `t` ms. Si no vale (parado, cayendo, ya frenado), el mismo array. */
export function frenar(reto: Reto, ayuda: boolean, frenadas: (number | null)[], t: number): (number | null)[] {
  const { i, u, acabado } = momento(reto, ayuda, frenadas, t);
  const freno = u - ARRANCA;
  if (acabado || freno < 0 || (frenadas[i] ?? null) !== null
    || freno >= frenada(reto.salidas[i]!, velocidad(reto, ayuda), reto.s, null).fin) return frenadas;
  return reto.salidas.map((_, k) => (k === i ? freno : frenadas[k] ?? null));
}

export const mejor = (j: Jugada) => j.reduce<number>((a, b) => (b === null ? a : Math.min(a, b)), TOPE + 1);

function distintas(azar: () => number): number[] {
  const quedan = [26, 27, 28, 29, 30, 31, 32, 33, 34];
  return [0, 1, 2].map(() => quedan.splice(Math.floor(azar() * quedan.length), 1)[0]!);
}

export const frena: Puro = {
  reto: (azar, vez) => (vez === 0
    ? { v: 10, s: 3, salidas: distintas(azar) }
    : { v: 10 + Math.floor(azar() * 5), s: [3, 5, 7][Math.floor(azar() * 3)]!, salidas: distintas(azar) }),
  nota: (j) => mejor(j),
  nula: (j) => mejor(j) > TOPE,
  texto: (j) => (mejor(j) > TOPE ? 'Tres veces al barranco' : `A ${mejor(j)} cm`),
  valida: (j): j is Jugada => Array.isArray(j) && j.length === 3
    && [0, 1, 2].every((i) => j[i] === null || (Number.isInteger(j[i]) && j[i] >= 0 && j[i] <= TOPE)),
  frase: () => 'Frena junto al barranco. Si te caes, no vale.',
  limite: () => 28000,
};
