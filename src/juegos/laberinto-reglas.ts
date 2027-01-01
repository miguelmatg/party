/* «Laberinto»: llevar un queso hasta el ratón sin tocar los setos. La parte sin página, para probarla.
   Todo se mide en casillas. */
import type { Juego } from './tipos.ts';

export interface Reto { c: number; f: number; semilla: number }
export interface Jugada { ms: number; avance: number }
type Puro = Pick<Juego<Reto, Jugada>, 'reto' | 'nota' | 'texto' | 'valida' | 'frase' | 'limite'>;

export const TIEMPO = 30000;
export const QUESO = 0.17, CHOQUE_AYUDA = 0.1, MEDIO_SETO = 0.06;
const PASO = 0.1, LLEGADA = 0.3;

export type Muro = [number, number, number, number];
export interface Trazado {
  c: number; f: number;
  /** Casillas (fila*c + columna) de la salida a la meta. */
  camino: number[];
  /** Setos, con el borde: x1, y1, x2, y2. */
  muros: Muro[];
}
export interface Punto { x: number; y: number }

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

/** Las casillas del camino buscado, según el ancho: práctica, primera vez y las demás. */
export const largo = (c: number): [number, number] => (c < 4 ? [6, 9] : c < 5 ? [8, 11] : [13, 18]);

function intento(c: number, f: number, azar: () => number): Trazado {
  const vecinas = (i: number) => {
    const x = i % c, y = Math.floor(i / c), v: number[] = [];
    if (x > 0) v.push(i - 1);
    if (x < c - 1) v.push(i + 1);
    if (y > 0) v.push(i - c);
    if (y < f - 1) v.push(i + c);
    return v;
  };
  const inicio = [0, c - 1, c * (f - 1), c * f - 1][Math.floor(azar() * 4)]!;
  /* Un árbol, sin bucles: se crece a veces desde la última casilla (pasillos largos) y a veces desde
     cualquiera (ramas). `antes` guarda por dónde se ha llegado a cada una. */
  const antes: number[] = [];
  antes[inicio] = -1;
  const vivas = [inicio], fondo: number[] = [];
  fondo[inicio] = 1;
  let meta = inicio;
  while (vivas.length) {
    const k = azar() < 0.5 ? vivas.length - 1 : Math.floor(azar() * vivas.length);
    const i = vivas[k]!;
    const libres = vecinas(i).filter((j) => antes[j] === undefined);
    if (!libres.length) { vivas.splice(k, 1); continue; }
    const j = libres[Math.floor(azar() * libres.length)]!;
    antes[j] = i;
    fondo[j] = fondo[i]! + 1;
    if (fondo[j]! > fondo[meta]!) meta = j;
    vivas.push(j);
  }
  const camino: number[] = [];
  for (let i = meta; i >= 0; i = antes[i]!) camino.unshift(i);
  const muros: Muro[] = [[0, 0, c, 0], [0, f, c, f], [0, 0, 0, f], [c, 0, c, f]];
  for (let i = 0; i < c * f; i++) {
    const x = i % c, y = Math.floor(i / c);
    if (x < c - 1 && antes[i] !== i + 1 && antes[i + 1] !== i) muros.push([x + 1, y, x + 1, y + 1]);
    if (y < f - 1 && antes[i] !== i + c && antes[i + c] !== i) muros.push([x, y + 1, x + 1, y + 1]);
  }
  return { c, f, camino, muros };
}

/** El laberinto del reto: se sortea hasta que el camino mide lo que toca; si no, el que más se acerque. */
export function trazado({ c, f, semilla }: Reto): Trazado {
  const azar = sorteo(semilla);
  const [de, a] = largo(c);
  let mejor: Trazado | null = null, peor = Infinity;
  for (let k = 0; k < 200 && peor > 0; k++) {
    const t = intento(c, f, azar);
    const lejos = Math.max(0, de - t.camino.length, t.camino.length - a);
    if (lejos < peor) { mejor = t; peor = lejos; }
  }
  return mejor!;
}

export const centro = (t: Trazado, i: number): Punto => ({ x: (i % t.c) + 0.5, y: Math.floor(i / t.c) + 0.5 });

/* Los setos son rectos: basta con recortar el punto a la caja del seto. */
export const choca = (t: Trazado, { x, y }: Punto, radio: number) => t.muros.some(([x1, y1, x2, y2]) => {
  const dx = x - Math.max(x1, Math.min(x2, x)), dy = y - Math.max(y1, Math.min(y2, y));
  return dx * dx + dy * dy < (radio + MEDIO_SETO) * (radio + MEDIO_SETO);
});

export interface Estado {
  /** Índices del camino: dónde se vuelve tras chocar y lo más lejos que se ha llegado. */
  bandera: number; lejos: number; llega: boolean;
}

export const cadaBandera = (ayuda: boolean) => (ayuda ? 1 : 4);

/**
 * Lleva el queso de `p` según el gesto (dx, dy), mirando cada 0,1 casillas: no se atraviesa nada.
 * Si choca, `p` es la última bandera.
 */
export function mover(t: Trazado, ayuda: boolean, e: Estado, p: Punto, dx: number, dy: number): { p: Punto; e: Estado; choca: boolean } {
  const n = Math.max(1, Math.ceil(Math.sqrt(dx * dx + dy * dy) / PASO));
  const meta = t.camino.length - 1;
  let { bandera, lejos, llega } = e;
  let q = p;
  for (let k = 1; k <= n && !llega; k++) {
    const s = { x: p.x + (dx * k) / n, y: p.y + (dy * k) / n };
    if (choca(t, s, ayuda ? CHOQUE_AYUDA : QUESO)) return { p: centro(t, t.camino[bandera]!), e: { bandera, lejos, llega }, choca: true };
    q = s;
    const i = t.camino.indexOf(Math.floor(s.y) * t.c + Math.floor(s.x));
    if (i < 0) continue;
    if (i > lejos) lejos = i;
    if (i > bandera && i % cadaBandera(ayuda) === 0 && i < meta) bandera = i;
    const m = centro(t, t.camino[meta]!);
    llega = i === meta && Math.abs(s.x - m.x) < LLEGADA && Math.abs(s.y - m.y) < LLEGADA;
  }
  return { p: q, e: { bandera, lejos, llega }, choca: false };
}

/** De 0 a 100; solo llegando es 100. */
export const avance = (t: Trazado, e: Estado) => (e.llega ? 100 : Math.min(99, Math.round((100 * e.lejos) / (t.camino.length - 1))));

export const segundos = (ms: number) => (Math.round(ms / 100) / 10).toFixed(1).replace('.', ',');

const entero = (x: unknown, max: number) => Number.isInteger(x) && (x as number) >= 0 && (x as number) <= max;

export const laberinto: Puro = {
  reto: (azar, vez) => ({ c: vez ? 5 : 4, f: vez ? 6 : 5, semilla: Math.floor(azar() * 1e9) }),
  nota: (j) => (j.avance === 100 ? Math.round(j.ms / 100) : 1000000 - j.avance),
  texto: (j) => (j.avance === 100 ? `${segundos(j.ms)} segundos` : `Se queda al ${j.avance} %`),
  valida(j): j is Jugada {
    const x = j as Jugada | null;
    return !!x && typeof x === 'object' && entero(x.ms, TIEMPO) && entero(x.avance, 100);
  },
  frase: () => 'Lleva el queso al ratón sin tocar los setos.',
  limite: () => TIEMPO + 3000,
};
