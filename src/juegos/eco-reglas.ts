/* «Eco»: repetir una serie de colores y sonidos que crece. La parte sin página, para probarla. */
import type { Juego } from './tipos.ts';

export interface Reto { serie: number[] }
/* La serie más larga acertada y lo que ha tardado en repetir las acertadas. */
export interface Jugada { n: number; ms: number }
type Puro = Pick<Juego<Reto, Jugada>, 'reto' | 'nota' | 'texto' | 'valida' | 'frase' | 'limite'>;

export const PRIMERA = 3, TOPE = 12;
/** Sin tocar este rato, se acabó. */
export const QUIETO = 8000;
/** Y al volver de un móvil bloqueado o una recarga, este rato más. */
export const MARGEN = 4000;
export const LIMITE = 110000;
/** A esta hora el móvil entrega lo que lleve, para que llegue antes del límite. */
export const ENTREGA = 100000;

/* Por dónde iba al cortarse (móvil bloqueado o recarga). */
export interface Corte {
  /** Cuándo empezó a tocarle o tocó por última vez; null si no era su turno. */
  ultimo: number | null;
  /** Se estaba enseñando la serie. */
  mostrando: boolean;
  /** Esta longitud ya se ha vuelto a enseñar por un corte. */
  cortado: boolean;
}

/**
 * Qué toca al volver: seguir donde estaba, acabar por no tocar a tiempo, enseñar la serie
 * (`repite`: por única vez tras cortarla) o darla por fallada.
 */
export function alVolver(c: Corte, ahora: number): 'sigue' | 'tarde' | 'muestra' | 'repite' | 'fallo' {
  if (c.ultimo !== null) return ahora - c.ultimo < QUIETO + MARGEN ? 'sigue' : 'tarde';
  if (!c.mostrando) return 'muestra';
  return c.cortado ? 'fallo' : 'repite';
}

/** Un color más (de 0 a 3), sin que salgan tres iguales seguidos. */
export function siguiente(serie: readonly number[], azar: () => number): number {
  const n = serie.length;
  const no = n > 1 && serie[n - 1] === serie[n - 2] ? serie[n - 1] : -1;
  const de = [0, 1, 2, 3].filter((c) => c !== no);
  return de[Math.min(de.length - 1, Math.floor(azar() * de.length))]!;
}

/** Los cuatro números en un orden cualquiera. */
export function barajar(azar: () => number): number[] {
  const v = [0, 1, 2, 3];
  for (let i = 3; i > 0; i--) {
    const j = Math.min(i, Math.floor(azar() * (i + 1)));
    const t = v[i]!;
    v[i] = v[j]!;
    v[j] = t;
  }
  return v;
}

/** Cuánto dura cada nota de una serie: de 0,55 s con tres a 0,3 s con doce. Con ayuda, la mitad más. */
export function nota(largo: number, ayuda: boolean): number {
  const t = Math.min(1, Math.max(0, (largo - PRIMERA) / (TOPE - PRIMERA)));
  return Math.round((550 - 250 * t) * (ayuda ? 1.5 : 1));
}

export const eco: Puro = {
  reto(azar) {
    const serie: number[] = [];
    while (serie.length < TOPE) serie.push(siguiente(serie, azar));
    return { serie };
  },
  /* Primero la más larga; con la misma, quien ha tardado menos, en décimas. */
  nota: (j) => Math.round(j.ms / 100) - j.n * 10000,
  texto: (j) => `Ha llegado a ${j.n}`,
  valida(j): j is Jugada {
    const x = j as Jugada | null;
    return !!x && typeof x === 'object' && Number.isInteger(x.n) && x.n >= PRIMERA && x.n <= TOPE
      && Number.isInteger(x.ms) && x.ms >= 0 && x.ms <= LIMITE;
  },
  frase: () => 'Repite la serie de colores y sonidos. Cada vez es más larga.',
  limite: () => LIMITE,
};
