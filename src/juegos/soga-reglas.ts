/* «La soga»: tocar cuando el aro se cierra; cada toque a tiempo tira y fuera de tiempo resbala.
   La parte sin página, para probarla. */
import type { Desenlace, Juego, JugadaDuelo } from './tipos.ts';

export type Reto = Record<string, never>;
export interface Jugada { fuerza: number }
/** Lo que ve la pantalla mientras se juega: la fuerza que lleva y si el último toque ha tirado. */
export interface Vivo { f: number; tira: boolean }

export const DURA = 15000;
/** Margen para acertar, a cada lado del pulso. Con ayuda, 1,6 veces. */
export const MARGEN = 110;
export const MARGEN_AYUDA = MARGEN * 1.6;
/** Lo que tarda el móvil en enterarse de un toque (de 30 a 80 ms): se le descuenta. */
export const RETARDO = 50;
/** Entre mensajes en vivo: como mucho 5 por segundo. */
export const CADA = 200;
export const CAE_MS = 2500;

/** Cuándo cae el pulso `k` (desde 1). De 90 a 150 por minuto en 15 s; después, a 150. */
export const pulso = (k: number) => (k <= 30 ? ((Math.sqrt(8100 + 480 * k) - 90) / 4) * 1000 : DURA + (k - 30) * 400);
/** Los pulsos que cuentan: el 30 ya caería en el final. */
export const PULSOS: number[] = Array.from({ length: 29 }, (_, i) => pulso(i + 1));

/* Hasta `plana` ms de error un toque vale 1; de ahí baja hasta `borde` en el límite. Resbalar resta.
   Con ayuda hay más margen, pero resbalar cuesta más: si no, tocar a ritmo fijo daría fuerza. */
const NORMAL = { margen: MARGEN, plana: 30, borde: 0.4, resbala: 0.75 };
const AYUDA = { margen: MARGEN_AYUDA, plana: 30, borde: 0.05, resbala: 2 };

/**
 * Juzga los toques, en orden, por su instante. Cada pulso se acierta una sola vez.
 * `golpes`: lo que ha valido cada toque; positivo si tira y negativo si resbala.
 */
export function juzga(toques: readonly number[], ayuda: boolean) {
  const { margen, plana, borde, resbala } = ayuda ? AYUDA : NORMAL;
  const usados: Record<number, boolean> = {};
  const golpes = toques.map((t) => {
    let k = 1, mejor = 0, error = Infinity;
    while (pulso(k) < t - margen) k++;
    for (; pulso(k) <= t + margen; k++) {
      const e = Math.abs(t - pulso(k));
      if (!usados[k] && e < error) { mejor = k; error = e; }
    }
    if (!mejor) return -resbala;
    usados[mejor] = true;
    return error <= plana ? 1 : 1 - ((1 - borde) * (error - plana)) / (margen - plana);
  });
  return { golpes, suma: golpes.reduce((a, b) => a + b, 0) };
}

/** De 0 a 100. Los toques de después del último pulso no cuentan. */
export function fuerza(toques: readonly number[], ayuda: boolean): number {
  const fin = PULSOS[PULSOS.length - 1]! + (ayuda ? MARGEN_AYUDA : MARGEN);
  const { suma } = juzga(toques.filter((t) => t <= fin), ayuda);
  return Math.round((100 * Math.max(0, Math.min(PULSOS.length, suma))) / PULSOS.length);
}

/** La fuerza media de un equipo; quien no manda nada cuenta como 0. */
export function media(fuerzas: readonly number[]): number {
  return fuerzas.length ? fuerzas.reduce((a, b) => a + b, 0) / fuerzas.length : 0;
}

const entero = (f: unknown) => typeof f === 'number' && Number.isInteger(f) && f >= 0 && f <= 100;

/* Quien ha salido de la sala no cuenta en la media: la tele tampoco lo pinta. */
function resolver(todas: JugadaDuelo<Jugada>[]): Desenlace {
  const jugadas = todas.filter((j) => !j.fuera);
  const de = (e: 0 | 1) => media(jugadas.filter((j) => j.papel.equipo === e).map((j) => j.jugada?.fuerza ?? 0));
  const textos: Record<string, string> = {};
  for (const j of jugadas) textos[j.id] = j.jugada ? `Fuerza ${j.jugada.fuerza}` : 'No ha tirado';
  /* Empatados, gana quien cayó en la casilla. */
  return { gana: de(1) > de(0) ? 1 : 0, textos };
}

type Puro = Pick<Juego<Reto, Jugada>, 'reto' | 'nota' | 'texto' | 'valida' | 'frase' | 'limite' | 'resolver' | 'revelado' | 'validaVivo' | 'deVivo'>;

export const soga: Puro = {
  reto: () => ({}),
  nota: (j) => -j.fuerza,
  texto: (j) => `Fuerza ${j.fuerza}`,
  valida: (j): j is Jugada => !!j && typeof j === 'object' && entero((j as Jugada).fuerza),
  validaVivo: (d) => !!d && typeof d === 'object' && entero((d as Vivo).f) && typeof (d as Vivo).tira === 'boolean',
  /* Para quien se queda sin mandar la jugada (móvil bloqueado): lo último que se vio de él. */
  deVivo: (d) => ({ fuerza: (d as Vivo).f }),
  frase: () => 'Toca cuando el aro se cierre. ¡Tira!',
  limite: () => DURA + 5000,
  resolver,
  revelado: () => CAE_MS,
};
