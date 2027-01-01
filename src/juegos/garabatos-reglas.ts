/* «Mini garabatos»: uno dibuja y los demás aciertan qué es. La parte sin página, para probarla. */
import type { Juego } from './tipos.ts';
import { ALIAS, GRUPOS, MUESTRAS } from './garabatos-palabras.ts';
import { validaTrazos, type Trazo } from './papel-trazos.ts';

export type { Trazo };
export interface Reto { palabra: string; opciones: string[] }
export interface Jugada { ms: number }

export const COLORES = ['#17324d', '#e5484d', '#2f6fed', '#37a84e', '#ffb22e', '#8a5a2b'];
export const GRUESOS = [16, 44];
export const DURA = 45000;
/** Con ayuda, los botones se abren a este rato: no vale tocar a ciegas. */
export const ABREN = 6000;
/** Lo que hay que esperar tras fallar: 4 s, 6, 8… Con ayuda, que son solo seis botones, el doble: 8, 12, 16… */
export const castigo = (fallos: number, ayuda = false) => (2000 + 2000 * fallos) * (ayuda ? 2 : 1);
/* Lo más que cabe en un dibujo. 45 s sin levantar el dedo a 120 puntos por segundo son 10 800. */
export const MAX_NUMEROS = 12000;
/* A partir de aquí, al levantar el dedo se quitan los puntos que sobran. */
const ALIGERA = 4000, MARGEN = 3;
const MAX_TRAZOS = 400, MAX_LOTE = 400;

export function barajar<T>(de: readonly T[], azar: () => number): T[] {
  const a = de.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.min(i, Math.floor(azar() * (i + 1)));
    const x = a[i]!; a[i] = a[j]!; a[j] = x;
  }
  return a;
}
const uno = <T>(de: readonly T[], azar: () => number) => de[Math.min(de.length - 1, Math.floor(azar() * de.length))]!;

/** Seis palabras de un grupo. La buena sale de un tercio distinto cada vez: nunca se repite seguida. */
function sacar(grupo: string[], vez: number, azar: () => number): Reto {
  const palabra = uno(grupo.filter((_, i) => i % 3 === vez % 3), azar);
  const otras = barajar(grupo.filter((x) => x !== palabra), azar).slice(0, 5);
  return { palabra, opciones: barajar([palabra, ...otras], azar) };
}

/** En la práctica, un dibujo hecho y sus palabras; nunca la de verdad. */
export function muestra(reto: Reto, azar: () => number): { reto: Reto; trazos: Trazo[] } {
  const m = uno(MUESTRAS.filter((x) => x.palabra !== reto.palabra), azar);
  const grupo = GRUPOS.filter((g) => g.indexOf(m.palabra) >= 0)[0]!;
  const otras = barajar(grupo.filter((x) => x !== m.palabra && x !== reto.palabra), azar).slice(0, 5);
  return { reto: { palabra: m.palabra, opciones: barajar([m.palabra, ...otras], azar) }, trazos: m.trazos };
}

/** Otra palabra para probar el papel. */
export function paraProbar(reto: Reto, azar: () => number): string {
  return uno(uno(GRUPOS, azar).filter((x) => x !== reto.palabra), azar);
}

/** «Un huevo frito» → «Huevo frito», para los botones. */
export function corta(palabra: string): string {
  const s = palabra.replace(/^(Un|Una|Unos|Unas|El|La) /, '');
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/* Sin mayúsculas ni tildes. */
const llano = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
/* Todas, por orden, con sus alias. Con un espacio delante para buscar por el principio de cualquier palabra. */
const PALABRAS = ([] as string[]).concat(...GRUPOS)
  .map((p) => ({ p, c: ` ${llano(corta(p))}`, alias: (ALIAS[p] ?? '').split('|').filter(Boolean).map((a) => ` ${llano(a)}`) }))
  .sort((a, b) => (a.c < b.c ? -1 : 1));

/* De mejor a peor: el nombre entero, un alias entero, el principio del nombre, otra de sus palabras, el principio de un alias. */
function puesto(x: (typeof PALABRAS)[number], q: string): number {
  if (x.c === q) return 0;
  if (x.alias.indexOf(q) >= 0) return 1;
  if (x.c.indexOf(q) === 0) return 2;
  if (x.c.indexOf(q) > 0) return 3;
  return x.alias.some((a) => a.indexOf(q) === 0) ? 4 : -1;
}

/** Lo que se ofrece al escribir: hasta 6, sin las ya falladas. */
export function buscar(texto: string, mal: readonly string[] = []): string[] {
  const q = ` ${llano(texto).trim().replace(/\s+/g, ' ').replace(/^(un|una|unos|unas|el|la) /, '')}`;
  if (q === ' ') return [];
  /* Con el mismo puesto, por orden de la lista (sort no lo respeta en los Chrome viejos). */
  return PALABRAS.map((x, i) => ({ p: x.p, i, n: mal.indexOf(x.p) < 0 ? puesto(x, q) : -1 }))
    .filter((x) => x.n >= 0).sort((a, b) => a.n - b.n || a.i - b.i)
    .slice(0, 6).map((x) => x.p);
}

export const segundos = (ms: number) => (ms / 1000).toFixed(1).replace('.', ',');

type Puro = Pick<Juego<Reto, Jugada>, 'reto' | 'nota' | 'texto' | 'valida' | 'frase' | 'limite' | 'sinTerminar'> & {
  conProtagonista: boolean;
  soloElPrimero: boolean;
  textoProtagonista(acierto: boolean, reto: Reto): string;
  validaVivo(d: unknown): boolean;
};

export const garabatos: Puro = {
  conProtagonista: true,
  soloElPrimero: true,
  reto: (azar, vez) => sacar(uno(GRUPOS, azar), vez, azar),
  /* En décimas, como se enseña. */
  nota: (j) => Math.round(j.ms / 100),
  texto: (j) => `Acierta en ${segundos(j.ms)} s`,
  sinTerminar: 'No lo ha acertado',
  textoProtagonista: (acierto, reto) => {
    const p = reto.palabra.charAt(0).toLowerCase() + reto.palabra.slice(1);
    return acierto ? `Dibujaba ${p}` : `Nadie ha acertado: ${p}`;
  },
  valida: (j): j is Jugada => {
    const ms = (j as Jugada | null)?.ms;
    return typeof ms === 'number' && ms > 0 && ms <= DURA + 3000;
  },
  validaVivo: (d) => validaVivo(d),
  frase: () => 'Uno dibuja. El primero que lo acierte, puntúa.',
  limite: () => DURA + 3000,
};

/* ---- El dibujo en vivo ----
   El móvil manda los puntos nuevos («lote»: trazo y desde qué número) y, al deshacer, borrar o
   reconectar, el dibujo entero («todo»). `v` sube con cada entero: así no se mezcla lo de antes. */

export type Vivo =
  | { t: 'lote'; v: number; i: number; d: number; c: number; g: number; p: number[] }
  | { t: 'todo'; v: number; tz: Trazo[] };

const entero = (x: unknown, min: number, max: number) => typeof x === 'number' && x % 1 === 0 && x >= min && x <= max;
const puntos = (p: unknown, max: number): p is number[] =>
  Array.isArray(p) && p.length % 2 === 0 && p.length <= max && p.every((n) => entero(n, 0, 1000));
const pluma = (x: { c?: unknown; g?: unknown }) => entero(x.c, 0, COLORES.length - 1) && entero(x.g, 1, 100);

export const validaDibujo = (tz: unknown): tz is Trazo[] =>
  validaTrazos(tz, MAX_NUMEROS) && tz.length <= MAX_TRAZOS && tz.every((t) => t.c < COLORES.length);

export function validaVivo(d: unknown): d is Vivo {
  const m = d as any;
  if (!m || !entero(m.v, 0, 1e9)) return false;
  if (m.t === 'todo') return validaDibujo(m.tz);
  return m.t === 'lote' && entero(m.i, 0, MAX_TRAZOS - 1) && entero(m.d, 0, MAX_NUMEROS) && m.d % 2 === 0
    && pluma(m) && puntos(m.p, MAX_LOTE);
}

/** El dibujo sin pasarse de lo que cabe. El mismo si ya cabía. */
export function recortar(tz: Trazo[]): Trazo[] {
  let libre = MAX_NUMEROS, cabe = tz.length <= MAX_TRAZOS;
  for (const t of tz) if ((libre -= t.p.length) < 0) cabe = false;
  if (cabe) return tz;
  libre = MAX_NUMEROS;
  const r: Trazo[] = [];
  for (const t of tz.slice(0, MAX_TRAZOS)) {
    if (libre < 2) break;
    const p = t.p.slice(0, libre - (libre % 2));
    libre -= p.length;
    r.push({ c: t.c, g: t.g, p });
  }
  return r;
}

/* Quita los puntos que se apartan menos de MARGEN de la recta que queda (Douglas-Peucker). */
function sobran(p: number[]): number[] {
  const n = p.length / 2;
  if (n < 3) return p;
  const queda = [0, n - 1], partes: [number, number][] = [[0, n - 1]];
  for (let par = partes.pop(); par; par = partes.pop()) {
    const [a, b] = par;
    const ax = p[a * 2]!, ay = p[a * 2 + 1]!, dx = p[b * 2]! - ax, dy = p[b * 2 + 1]! - ay, d2 = dx * dx + dy * dy;
    let lejos = MARGEN, cual = 0;
    for (let i = a + 1; i < b; i++) {
      const x = p[i * 2]! - ax, y = p[i * 2 + 1]! - ay;
      const t = d2 ? Math.max(0, Math.min(1, (x * dx + y * dy) / d2)) : 0;
      const d = Math.hypot(x - t * dx, y - t * dy);
      if (d > lejos) { lejos = d; cual = i; }
    }
    if (!cual) continue;
    queda.push(cual);
    partes.push([a, cual], [cual, b]);
  }
  const r: number[] = [];
  for (const i of queda.sort((a, b) => a - b)) r.push(p[i * 2]!, p[i * 2 + 1]!);
  return r;
}

/** Con un dibujo ya grande, los mismos trazos con menos puntos. El mismo si no hay nada que quitar. */
export function aligerar(tz: Trazo[]): Trazo[] {
  if (largo(tz) <= ALIGERA) return tz;
  const r = tz.map((t) => ({ c: t.c, g: t.g, p: sobran(t.p) }));
  return largo(r) < largo(tz) ? r : tz;
}

/** Lo que falta por mandar, sabiendo cuántos números de cada trazo ya han salido. */
export function lotesNuevos(v: number, tz: Trazo[], enviados: readonly number[]): { lotes: Vivo[]; enviados: number[] } {
  const lotes: Vivo[] = [];
  tz.forEach((t, i) => {
    for (let d = enviados[i] ?? 0; d < t.p.length; d += MAX_LOTE) {
      lotes.push({ t: 'lote', v, i, d, c: t.c, g: t.g, p: t.p.slice(d, d + MAX_LOTE) });
    }
  });
  return { lotes, enviados: tz.map((t) => t.p.length) };
}

type Lote = Extract<Vivo, { t: 'lote' }>;
/** Lo que la pantalla sabe del dibujo. `espera`: lotes que han llegado antes que lo que les falta. */
export interface Lienzo { v: number; tz: Trazo[]; espera: Lote[] }
export const lienzoVacio = (): Lienzo => ({ v: 0, tz: [], espera: [] });

function poner(l: Lienzo, m: Lote): boolean {
  const t = l.tz[m.i];
  const hay = t ? t.p.length : 0;
  if (m.v !== l.v || m.i > l.tz.length || m.d > hay) return false;
  const nuevo = m.p.slice(hay - m.d);
  if (!t) l.tz[m.i] = { c: m.c, g: m.g, p: nuevo };
  else if (nuevo.length) l.tz[m.i] = { c: t.c, g: t.g, p: t.p.concat(nuevo) };
  return true;
}

/** Junta un mensaje con lo que hay (cambia `l`). Repetidos, viejos o desordenados no rompen nada. */
export function juntar(l: Lienzo, m: Vivo): Lienzo {
  if (m.t === 'todo') {
    /* Uno de la misma versión no quita puntos que ya se tenían. */
    if (m.v < l.v || (m.v === l.v && largo(m.tz) < largo(l.tz))) return l;
    l.v = m.v;
    l.tz = m.tz.slice();
  } else if (m.v >= l.v && l.espera.length < 200) {
    l.espera.push(m);
  }
  for (let sigue = true; sigue;) {
    const antes = l.espera.length;
    l.espera = l.espera.filter((x) => x.v >= l.v && !poner(l, x));
    sigue = l.espera.length < antes;
  }
  return l;
}
const largo = (tz: Trazo[]) => tz.reduce((n, t) => n + t.p.length, 0);
