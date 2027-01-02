/* «El intruso»: de muchos dibujos iguales, uno es distinto. La parte sin página, para probarla. */
import type { Juego } from './tipos.ts';

export interface Reto { semilla: number; vez: number }
export interface Jugada { n: number; ms: number }
type Puro = Pick<Juego<Reto, Jugada>, 'reto' | 'nota' | 'texto' | 'nula' | 'valida' | 'frase' | 'limite' | 'sinTerminar'>;

export const DIBUJOS = ['gallina', 'botijo', 'farol', 'pez', 'bota', 'sombrero', 'queso', 'gato', 'tambor', 'flor'] as const;
export const CAMBIOS = ['reves', 'falta', 'sobra', 'postura'] as const;
export type Dibujo = (typeof DIBUJOS)[number];
export type Cambio = (typeof CAMBIOS)[number];

export const TOTAL = 30;
/** Lo que se juega, lo que se celebra un acierto, el castigo de un fallo y cuándo se mueve con ayuda. */
export const DURA = 25000, GAG = 400, CASTIGO = 1500, SE_MUEVE = 4000;

export interface Tablero {
  dibujo: Dibujo;
  cambio: Cambio;
  lado: number;
  /** Casilla del intruso antes de girar el tablero. */
  sitio: number;
}

/* Azar con semilla (mulberry32): lo mismo en todos los aparatos. */
function sorteo(semilla: number) {
  let a = semilla >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* 3×3, dos de 4×4 y luego 5×5; desde la segunda vez, sin el 3×3. */
const tamano = (i: number, vez: number) => {
  const k = vez ? i + 1 : i;
  return k === 0 ? 3 : k < 3 ? 4 : 5;
};

/** Los tableros del reto, los mismos para todos (con ayuda, todos de 3×3). */
export function tableros(reto: Reto, ayuda: boolean): Tablero[] {
  const azar = sorteo(reto.semilla);
  const salen: Tablero[] = [];
  for (let i = 0; i < TOTAL; i++) {
    /* Tres seguidos nunca repiten dibujo. */
    const quedan = DIBUJOS.filter((d) => d !== salen[i - 1]?.dibujo && d !== salen[i - 2]?.dibujo);
    const dibujo = quedan[Math.floor(azar() * quedan.length)]!;
    const cambio = CAMBIOS[Math.floor(azar() * CAMBIOS.length)]!;
    const lado = ayuda ? 3 : tamano(i, reto.vez);
    salen.push({ dibujo, cambio, lado, sitio: Math.floor(azar() * lado * lado) });
  }
  return salen;
}

/** Cada móvil gira (0-3) o refleja y gira (4-7) el tablero: mirar el del vecino no sirve. */
export function girar(sitio: number, lado: number, giro: number): number {
  let f = Math.floor(sitio / lado), c = sitio % lado;
  if (giro >= 4) c = lado - 1 - c;
  for (let i = giro % 4; i > 0; i--) [f, c] = [c, lado - 1 - f];
  return f * lado + c;
}

/** Cómo va uno. Todo en hora del reloj, para seguir igual tras recargar. */
export interface Estado {
  desde: number;
  giro: number;
  n: number;
  /** Del «¡Ya!» al último acierto. */
  ms: number;
  /** Cuándo empieza el tablero de ahora y hasta cuándo dura el castigo. */
  ini: number;
  castigo: number;
}

export const empezar = (desde: number, giro: number): Estado => ({ desde, giro, n: 0, ms: 0, ini: desde, castigo: 0 });

/** Lo que pasa al tocar: el mismo estado si el toque no cuenta. */
export function tocar(e: Estado, acierto: boolean, ahora: number, dura = DURA, total = TOTAL): Estado {
  if (ahora >= e.desde + dura || ahora < e.ini || ahora < e.castigo || e.n >= total) return e;
  if (!acierto) return { ...e, castigo: ahora + CASTIGO };
  return { ...e, n: e.n + 1, ms: Math.max(0, Math.round(ahora - e.desde)), ini: ahora + GAG };
}

const cuantos = (n: number) => `${n} ${n === 1 ? 'intruso' : 'intrusos'}`;

export const intruso: Puro = {
  reto: (azar, vez) => ({ semilla: Math.floor(azar() * 1e9), vez }),
  /* Primero los pillados; con los mismos, quién tardó menos en el último. */
  nota: (j) => -j.n * 1000 + Math.round(j.ms / 100),
  texto: (j) => (j.n ? cuantos(j.n) : 'Ni uno'),
  nula: (j) => j.n === 0,
  sinTerminar: 'Ni uno',
  valida(j): j is Jugada {
    const x = j as Jugada | null;
    return !!x && typeof x === 'object' && Number.isInteger(x.n) && x.n >= 0 && x.n <= TOTAL
      && Number.isInteger(x.ms) && x.ms >= 0 && x.ms <= DURA;
  },
  frase: () => 'Uno es distinto. ¡Tócalo!',
  limite: () => DURA + 3000,
};
