/* «Mitad y mitad»: cortar tres cosas por la mitad con un trazo. La parte sin página. */
import type { Juego } from './tipos.ts';
import { area, recortar, toca, type Linea, type Punto } from './mitad-formas.ts';

export interface Reto { formas: number[]; giros: number[] }
/** El porcentaje del lado menor en cada corte, con un decimal. */
export type Jugada = number[];

type Puro = Pick<Juego<Reto, Jugada>, 'reto' | 'nota' | 'texto' | 'valida' | 'frase' | 'limite'>;

export const CORTE_MS = 12000, PAUSA_MS = 1600;
/** Un trazo más corto que esto (sobre 100) es un toque sin querer. */
const MINIMO = 10;

export const porciento = (n: number) => n.toFixed(1).replace('.', ',');

/** El lado menor, en porcentaje con un decimal. */
export function reparto(poli: Punto[], l: Linea): number {
  const a = Math.abs(area(recortar(poli, l, 1))), b = Math.abs(area(recortar(poli, l, -1)));
  return Math.round((Math.min(a, b) / (a + b)) * 1000) / 10;
}

/** Lo que corta un trazo, o null si no gasta el corte: muy corto, sin tocar la forma o de refilón. */
export function corte(poli: Punto[], trazo: Linea): number | null {
  if (Math.hypot(trazo[2] - trazo[0], trazo[3] - trazo[1]) < MINIMO || !toca(poli, trazo)) return null;
  const p = reparto(poli, trazo);
  return p >= 1 ? p : null;
}

export interface Corte { p: number; linea: Linea | null }
/** Lo cortado y cuándo empezó (o empezará, tras la pausa) el corte que toca. */
export interface Marcha { cortes: Corte[]; desde: number }

/** Da por perdidos, con 0, los cortes a los que se les ha pasado el tiempo. */
export function alDia(m: Marcha, ahora: number): Marcha {
  let { cortes, desde } = m;
  while (cortes.length < 3 && ahora >= desde + CORTE_MS) {
    cortes = [...cortes, { p: 0, linea: null }];
    desde += CORTE_MS + PAUSA_MS;
  }
  return cortes === m.cortes ? m : { cortes, desde };
}

/** Las de la práctica: una de cada dificultad, nunca la del reto, y giradas al azar. */
export function deprueba(reto: Reto, azar: () => number): Reto {
  const uno = (n: number) => Math.min(n - 1, Math.floor(azar() * n));
  const formas = reto.formas.map((f, g) => {
    const otras = [0, 1, 2, 3].map((k) => g * 4 + k).filter((x) => x !== f);
    return otras[uno(otras.length)]!;
  });
  return { formas, giros: formas.map(() => uno(91) - 45) };
}

const decimas = (j: Jugada) => j.reduce((s, p) => s + Math.round(p * 10), 0);

export const mitad: Puro = {
  /* Hay 12 formas, 4 por dificultad: las veces pares sale una de las dos primeras de cada grupo y
     las impares una de las otras dos, así al repetir salen otras sin tener que recordar. */
  reto(azar, vez) {
    const uno = (n: number) => Math.min(n - 1, Math.floor(azar() * n));
    const formas = [0, 1, 2].map((g) => g * 4 + (vez % 2) * 2 + uno(2));
    return { formas, giros: formas.map(() => uno(91) - 45) };
  },
  nota: (j) => 1500 - decimas(j),
  texto: ([a, b, c]) => `${porciento(a!)}, ${porciento(b!)} y ${porciento(c!)}`,
  valida: (j): j is Jugada => Array.isArray(j) && j.length === 3
    && j.every((p) => typeof p === 'number' && p >= 0 && p <= 50 && Math.abs(p * 10 - Math.round(p * 10)) < 1e-6),
  frase: () => 'Corta cada cosa por la mitad, de un solo trazo.',
  limite: () => 45000,
};
