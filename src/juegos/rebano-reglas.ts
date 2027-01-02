/* «El rebaño»: contar las ovejas que pasan. La parte sin página, para probarla. */
import type { Juego } from './tipos.ts';

export interface Reto { n: number; semilla: number; negras: number }
export interface Jugada { n: number; ms: number }
type Puro = Pick<Juego<Reto, Jugada>, 'reto' | 'nota' | 'texto' | 'valida' | 'frase' | 'limite' | 'voz'>;

/** Lo que tarda en pasar el rebaño, y el rato para contestar después. */
export const PASAN = 11000, CONTESTAR = 15000;
/** Con ayuda se elige entre tres, pero se suma esto al tiempo. */
export const RECARGO = 2000;

/** Las que hay que contar. */
export const buenas = (r: Reto) => r.negras || r.n;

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
const entero = (x: number, de: number, a: number) => Math.min(a, de + Math.floor(x * (a - de + 1)));

export const rebano: Puro = {
  reto(azar, vez) {
    const semilla = Math.floor(azar() * 1e9);
    if (vez === 0) return { n: entero(azar(), 8, 18), semilla, negras: 0 };
    const n = entero(azar(), 11, 24);
    /* La mitad de las veces se cuentan solo las negras; siempre quedan blancas de sobra. */
    return { n, semilla, negras: azar() < 0.5 ? entero(azar(), 5, Math.min(10, n - 5)) : 0 };
  },
  /* Primero la diferencia; con la misma, las décimas de segundo. */
  nota: (j, reto) => Math.abs(j.n - buenas(reto)) * 1000 + Math.round(j.ms / 100),
  texto: (j, reto) => (j.n === buenas(reto) ? `¡Las ${j.n}!` : `Ha dicho ${j.n}, eran ${buenas(reto)}`),
  valida(j): j is Jugada {
    const x = j as Jugada | null;
    return !!x && typeof x === 'object' && Number.isInteger(x.n) && x.n >= 0 && x.n <= 99
      && typeof x.ms === 'number' && x.ms >= 0 && x.ms <= CONTESTAR + RECARGO;
  },
  voz: (reto) => (reto.negras ? 'rebano-negras' : 'rebano'),
  frase: (reto) => (reto.negras ? 'Van a pasar ovejas. Cuenta solo las negras.' : 'Van a pasar ovejas. ¿Cuántas son?'),
  limite: () => PASAN + CONTESTAR + 3000,
};

/** Las tres opciones de la ayuda, de menor a mayor; en qué sitio cae la buena sale de la semilla. */
export function opciones(reto: Reto): number[] {
  const g = buenas(reto);
  const sitio = Math.min(entero(sorteo(reto.semilla ^ 0x5eed)(), 0, 2), g - 1);
  return [0, 1, 2].map((i) => g + i - sitio);
}

export interface Oveja {
  negra: boolean;
  /** 1: de izquierda a derecha; -1: al revés. */
  lado: 1 | -1;
  /** Altura en el prado, de 0 (arriba, al fondo) a 1 (abajo, delante). */
  y: number;
  escala: number;
  /** Cuándo asoma y cuánto tarda en cruzar, en ms. */
  entra: number;
  tarda: number;
}

/** Lo que mide una oveja en un prado de `ancho`×`alto` píxeles. */
export function medidas(o: Oveja, ancho: number, alto: number) {
  const h = Math.min(alto * 0.2, ancho * 0.13) * o.escala;
  const w = h * 1.25;
  /* Un poco más allá del borde: al trotar, el dibujo se inclina. */
  const izq = -w * 1.1, der = ancho + w * 0.1;
  return { w, h, arriba: o.y * (alto - h), de: o.lado > 0 ? izq : der, a: o.lado > 0 ? der : izq };
}

/* Prados de muestra: tele, móvil y tablet de pie, y el de la práctica. */
export const PRADOS: [number, number][] = [[960, 390], [1900, 800], [800, 640], [800, 450], [288, 190], [288, 162]];

/** Cuántas ovejas no se ven nunca enteras y cuántas parejas van pegadas en un prado así. */
export function problemas(ovejas: Oveja[], ancho: number, alto: number) {
  const m = ovejas.map((o) => medidas(o, ancho, alto));
  const fin = Math.max(...ovejas.map((o) => o.entra + o.tarda));
  const vista = ovejas.map(() => false);
  /* Muestras en las que i está en el prado, y en las que además va encima de j. */
  const andando = ovejas.map(() => 0);
  const juntas = new Map<number, number>();
  const x: number[] = [];
  for (let t = 0; t <= fin; t += 80) {
    ovejas.forEach((o, i) => {
      const p = (t - o.entra) / o.tarda;
      x[i] = p >= 0 && p <= 1 ? m[i]!.de + (m[i]!.a - m[i]!.de) * p : NaN;
    });
    ovejas.forEach((o, i) => {
      const a = m[i]!, xa = x[i]!;
      if (!(xa > -a.w / 2 && xa < ancho - a.w / 2)) return;
      andando[i]!++;
      let tapada = false;
      for (let j = 0; j < ovejas.length; j++) {
        if (j === i) continue;
        const b = m[j]!, dx = Math.abs(x[j]! + b.w / 2 - xa - a.w / 2), dy = Math.abs(b.arriba + b.h / 2 - a.arriba - a.h / 2);
        /* El dibujo no llena su caja: cuenta el 85 %. */
        if (ovejas[j]!.y > o.y && dx < (a.w + b.w) * 0.425 && dy < (a.h + b.h) * 0.425) tapada = true;
        if (dx < a.w * 0.6 && dy < a.h * 0.6) juntas.set(i * 100 + j, (juntas.get(i * 100 + j) ?? 0) + 1);
      }
      if (!tapada && xa >= 0 && xa <= ancho - a.w) vista[i] = true;
    });
  }
  let pegadas = 0;
  juntas.forEach((v, k) => { if (v > andando[Math.floor(k / 100)]! * 0.6) pegadas++; });
  return { ocultas: vista.filter((v) => !v).length, pegadas };
}

const CARRILES = 5;

function intento(reto: Reto, dura: number, azar: () => number): Oveja[] {
  const baraja = <T>(l: T[]) => {
    for (let i = l.length - 1; i > 0; i--) {
      const j = Math.floor(azar() * (i + 1));
      [l[i], l[j]] = [l[j]!, l[i]!];
    }
    return l;
  };
  const negras = baraja(Array.from({ length: reto.n }, (_, i) => i < reto.negras));
  let carriles: number[] = [];
  /* Un rebaño pequeño (el de la práctica, en el móvil) se dibuja más grande. */
  const talla = reto.n <= 6 ? 1.4 : 1;
  return negras.map((negra, i) => {
    if (!carriles.length) carriles = baraja([0, 1, 2, 3, 4]);
    const y = Math.min(1, Math.max(0, (carriles.pop()! + (azar() - 0.5) * 0.5) / (CARRILES - 1)));
    const tarda = Math.round(dura * (0.3 + azar() * 0.16));
    /* Entran por turnos, con algo de desorden. */
    const turno = Math.min(1, Math.max(0, (i + azar() * 0.8 - 0.4) / Math.max(1, reto.n - 1)));
    return { negra, y, tarda, lado: azar() < 0.5 ? 1 : -1, escala: (0.85 + y * 0.25 + azar() * 0.08) * talla, entra: Math.round(turno * (dura - 150 - tarda)) };
  });
}

/** El recorrido de cada oveja, de atrás hacia delante. Sale entero de la semilla. */
export function recorridos(reto: Reto, dura = PASAN): Oveja[] {
  const azar = sorteo(reto.semilla);
  let mejor: Oveja[] = [], peor = Infinity;
  /* Se sortea hasta que en todos los prados se ven todas y ninguna va pegada a otra. */
  for (let k = 0; k < 200 && peor > 0; k++) {
    const ovejas = intento(reto, dura, azar);
    let mal = 0;
    for (const [w, h] of PRADOS) {
      const p = problemas(ovejas, w, h);
      mal += p.ocultas + p.pegadas;
      if (mal >= peor) break;
    }
    if (mal < peor) { mejor = ovejas; peor = mal; }
  }
  return mejor.sort((a, b) => a.y - b.y);
}
