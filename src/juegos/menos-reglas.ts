/* «La menos pensada»: cinco rondas, tres puertas, y cobra quien va a la de menos gente. La parte sin página, para probarla. */
import type { Juego } from './tipos.ts';

/** Puerta: 0 roja (sol), 1 azul (pez), 2 verde (herradura). */
export type Puerta = 0 | 1 | 2;
/** Estrellas de cada puerta en cada ronda. */
export interface Reto { valores: number[][] }
/** Una puerta por ronda. */
export type Jugada = Puerta[];
type Puro = Pick<Juego<Reto, Jugada>, 'reto' | 'nota' | 'texto' | 'valida' | 'frase' | 'limite' | 'conjunta'>;

export const RONDAS = 5;
export const PUERTAS: Puerta[] = [0, 1, 2];
export const NOMBRES = ['roja', 'azul', 'verde'];
export const ELIGE_MS = 15000;
/* El revelado: entrada, cada ronda (con sus momentos) y el final. */
export const ENTRA_MS = 1000, CUENTA_MS = 600, ABRE_MS = 1100, RONDA_MS = 2400, FINAL_MS = 1500;
export const REVELA_MS = ENTRA_MS + RONDAS * RONDA_MS + FINAL_MS;

export const puertaAlAzar = (azar: () => number) => Math.min(2, Math.floor(azar() * 3)) as Puerta;

/** Las estrellas de una ronda: todas 1, menos la que se diga (las tres si es -1), que valen 2. */
const fila = (doble: number) => PUERTAS.map((p) => (doble < 0 || p === doble ? 2 : 1));

/** Completa al azar lo que falte. Sin haber elegido nada, null. */
export function completa(v: Puerta[], azar: () => number): Jugada | null {
  if (!v.length) return null;
  const r = v.slice(0, RONDAS);
  while (r.length < RONDAS) r.push(puertaAlAzar(azar));
  return r;
}

export interface Ronda {
  /** Cuánta gente hay en cada puerta. */
  gente: number[];
  /** Las puertas que cobran. */
  cobran: boolean[];
}

/** Cobra la puerta con menos gente, sin contar las vacías; si van todos a la misma, ninguna. */
export function ronda(elegidas: Puerta[]): Ronda {
  const gente = PUERTAS.map((p) => elegidas.filter((e) => e === p).length);
  const llenas = gente.filter((n) => n > 0);
  const menos = llenas.length > 1 ? Math.min(...llenas) : -1;
  return { gente, cobran: gente.map((n) => n === menos) };
}

/** Lo que pasa en cada ronda y lo que lleva cada uno tras ella. */
export function partida(jugadas: { id: string; jugada: Jugada }[], reto: Reto) {
  const llevan = jugadas.map(() => 0);
  return reto.valores.map((valores, i) => {
    const r = ronda(jugadas.map((j) => j.jugada[i]!));
    const gana = jugadas.map((j) => (r.cobran[j.jugada[i]!] ? valores[j.jugada[i]!]! : 0));
    gana.forEach((g, k) => { llevan[k]! += g; });
    return { ...r, gana, llevan: llevan.slice() };
  });
}

export const estrellas = (n: number) => `${n} ${n === 1 ? 'estrella' : 'estrellas'}`;

export const menos: Puro = {
  reto: (azar, vez) => ({
    valores: Array.from({ length: RONDAS }, (_, i) => (vez === 0 ? fila(i === RONDAS - 1 ? -1 : 3) : fila(puertaAlAzar(azar)))),
  }),
  /* No se usan: puntúa `conjunta`, que ve las jugadas de todos. */
  nota: () => 0,
  texto: () => 'Ha elegido',
  conjunta(jugadas, reto) {
    const rondas = partida(jugadas, reto);
    const total = rondas[rondas.length - 1]!.llevan;
    const alguien = total.some((n) => n > 0);
    const r: Record<string, { nota: number | null; texto: string }> = {};
    jugadas.forEach((j, k) => { r[j.id] = { nota: alguien ? 0 - total[k]! : null, texto: estrellas(total[k]!) }; });
    return r;
  },
  valida: (j): j is Jugada => Array.isArray(j) && j.length === RONDAS
    && Array.from(j).every((p) => p === 0 || p === 1 || p === 2),
  frase: () => 'Ve a la puerta con menos gente.',
  /* Un margen para que llegue lo que el móvil manda al agotarse su tiempo. */
  limite: () => ELIGE_MS + 3000,
};
