/* «Calcado»: ver un dibujo y repetirlo de memoria. La parte sin página: el reto y el parecido. */
import type { Juego } from './tipos.ts';
import { validaTrazos, type Trazo } from './papel-trazos.ts';
import { DIBUJOS } from './calcado-dibujos.ts';

export interface Reto { dibujo: number; espejo: boolean }
export interface Jugada { trazos: Trazo[] }

type Puro = Pick<Juego<Reto, Jugada>, 'reto' | 'nota' | 'texto' | 'valida' | 'frase' | 'limite'>;

export const VE_MS = 3000, VE_AYUDA_MS = 6000, DIBUJA_MS = 25000;
export const MAXIMO = 1200;
export const GROSOR = 16;

/** El dibujo del reto, ya del lado que toca. */
export function modelo({ dibujo, espejo }: Reto): Trazo[] {
  return DIBUJOS[dibujo]!.trazos.map((p) => ({ c: 0, g: GROSOR, p: p.map((v, i) => (espejo && i % 2 === 0 ? 1000 - v : v)) }));
}

/** Los puntos de guía de la ayuda: donde empieza y acaba cada trazo (y enfrente, si se cierra). */
export function guias(reto: Reto): [number, number][] {
  const puntos: [number, number][] = [];
  const pon = (p: number[], i: number) => {
    const x = p[i]!, y = p[i + 1]!;
    if (!puntos.some((q) => Math.hypot(q[0] - x, q[1] - y) < 40)) puntos.push([x, y]);
  };
  for (const { p } of modelo(reto)) {
    pon(p, 0);
    const cerrado = Math.hypot(p[0]! - p[p.length - 2]!, p[1]! - p[p.length - 1]!) < 20;
    pon(p, cerrado ? Math.floor(p.length / 4) * 2 : p.length - 2);
  }
  return puntos;
}

/* Quita los puntos que se apartan menos de `margen` de la recta que queda (Douglas-Peucker). */
function aligerar(p: number[], margen: number): number[] {
  const n = p.length / 2;
  if (n < 3) return p.slice();
  const queda = [0, n - 1];
  const parte = (a: number, b: number) => {
    const ax = p[a * 2]!, ay = p[a * 2 + 1]!, dx = p[b * 2]! - ax, dy = p[b * 2 + 1]! - ay, d2 = dx * dx + dy * dy;
    let lejos = 0, cual = 0;
    for (let i = a + 1; i < b; i++) {
      const x = p[i * 2]! - ax, y = p[i * 2 + 1]! - ay;
      const t = d2 ? Math.max(0, Math.min(1, (x * dx + y * dy) / d2)) : 0;
      const d = Math.hypot(x - t * dx, y - t * dy);
      if (d > lejos) { lejos = d; cual = i; }
    }
    if (lejos <= margen) return;
    queda.push(cual);
    parte(a, cual);
    parte(cual, b);
  };
  parte(0, n - 1);
  return queda.sort((a, b) => a - b).reduce<number[]>((s, i) => (s.push(p[i * 2]!, p[i * 2 + 1]!), s), []);
}

/** Para mandarlo: como mucho 1200 números. */
export function simplificar(trazos: Trazo[]): Trazo[] {
  for (let margen = 3; ; margen *= 1.5) {
    const s = trazos.map((t) => ({ c: t.c, g: t.g, p: aligerar(t.p, margen) }));
    if (s.reduce((n, t) => n + t.p.length, 0) <= MAXIMO) return s;
    /* Ni dejándolos en rectas cabe (cientos de toques sueltos): se quedan los primeros. */
    if (margen > 300) {
      let n = 0;
      return s.filter((t) => (n += t.p.length) <= MAXIMO);
    }
  }
}

/* El parecido. Los dos dibujos se cambian por puntos repartidos por longitud, cada uno con la
   dirección de la línea allí. Un punto cuenta si en el otro dibujo hay cerca uno que va igual. */

/* Cada cuánto se toma un punto, sobre el papel de 1000. */
const PASO = 20;
/* Hasta CERCA cuenta entero; a partir de LEJOS, nada. */
const CERCA = 18, LEJOS = 80;
/* Dibujar mucho más de lo que hay resta; repasar lo ya dibujado no cuenta como más. */
const SOBRA = 1.35;
/* Un trazo a menos de esto de otro que va igual es un repaso. */
const REPASO = 30;
/* Los puntos que se comparan de cada dibujo, por largo que sea: la tele tiene que ir suelta. */
const PUNTOS = 300;
/* Por si el dibujo está algo girado: además de como viene, se prueba así. */
const GIROS = [-10, -5, 5, 10];

/** Cuartetos x, y, dirección (dx, dy): todos seguidos en un solo array, que es más rápido. */
function muestras(trazos: Trazo[], paso: number): number[] {
  const todas: number[] = [];
  for (const { p } of trazos) {
    const xy = [p[0]!, p[1]!];
    let resto = paso;
    for (let i = 2; i < p.length; i += 2) {
      let ax = p[i - 2]!, ay = p[i - 1]!, d = Math.hypot(p[i]! - ax, p[i + 1]! - ay);
      while (d >= resto) {
        ax += ((p[i]! - ax) * resto) / d;
        ay += ((p[i + 1]! - ay) * resto) / d;
        d -= resto;
        resto = paso;
        xy.push(ax, ay);
      }
      resto -= d;
    }
    const n = xy.length / 2;
    for (let i = 0; i < n; i++) {
      /* La dirección se mira a lo ancho de unos puntos, para que no la mueva un temblor. */
      const a = Math.max(0, i - 2) * 2, b = Math.min(n - 1, i + 2) * 2;
      const dx = xy[b]! - xy[a]!, dy = xy[b + 1]! - xy[a + 1]!, d = Math.hypot(dx, dy);
      todas.push(xy[i * 2]!, xy[i * 2 + 1]!, d > 1 ? dx / d : 0, d > 1 ? dy / d : 0);
    }
  }
  return todas;
}

/* Los puntos del dibujo sin lo repasado: así lo repetido ni pesa ni suma largo. Cada uno mira
   solo los de las casillas de al lado, que un garabato tiene miles. */
function sinRepasos(m: number[], paso: number, cerca: number): number[] {
  const unicos: number[] = [], casillas = new Map<number, number[]>();
  for (let i = 0; i < m.length; i += 4) {
    const x = m[i]!, y = m[i + 1]!, dx = m[i + 2]!, dy = m[i + 3]!;
    const cx = Math.floor(x / cerca), cy = Math.floor(y / cerca);
    let repetido = false;
    for (let a = cx - 1; a <= cx + 1 && !repetido; a++) {
      for (let b = cy - 1; b <= cy + 1 && !repetido; b++) {
        for (const k of casillas.get(a * 100000 + b) ?? []) {
          const ex = x - unicos[k]!, ey = y - unicos[k + 1]!, ux = unicos[k + 2]!, uy = unicos[k + 3]!;
          /* A lo largo, menos de medio paso (así no se quita el siguiente de su mismo trazo). */
          repetido = Math.abs(dx * ux + dy * uy) > 0.8 && Math.abs(ex * ux + ey * uy) < paso * 0.6 && Math.abs(ex * uy - ey * ux) < cerca;
          if (repetido) break;
        }
      }
    }
    if (repetido) continue;
    const c = cx * 100000 + cy, lista = casillas.get(c);
    if (lista) lista.push(unicos.length);
    else casillas.set(c, [unicos.length]);
    unicos.push(x, y, dx, dy);
  }
  return unicos;
}

/* Como mucho PUNTOS, cogidos a saltos iguales: cada parte sigue pesando según lo que mide. */
function pocos(m: number[]): number[] {
  const n = m.length / 4;
  if (n <= PUNTOS) return m;
  const r: number[] = [];
  for (let i = 0; i < PUNTOS; i++) {
    const k = Math.floor(((i + 0.5) * n) / PUNTOS) * 4;
    r.push(m[k]!, m[k + 1]!, m[k + 2]!, m[k + 3]!);
  }
  return r;
}

/* Unos puntos repartidos en casillas, para mirar solo los de alrededor. Se prepara una vez. */
interface Rejilla { p: number[]; lado: number; x: number; y: number; ancho: number; alto: number; casillas: number[][] }
function rejilla(p: number[], lado: number): Rejilla {
  /* Medio punto de holgura, para que el redondeo no deje ninguno fuera. */
  const c = caja(p), x = c.x - c.ancho / 2 - 0.5, y = c.y - c.alto / 2 - 0.5;
  const ancho = Math.floor((c.ancho + 1) / lado) + 1, alto = Math.floor((c.alto + 1) / lado) + 1;
  const casillas: number[][] = Array.from({ length: ancho * alto }, () => []);
  for (let i = 0; i < p.length; i += 4) casillas[Math.floor((p[i + 1]! - y) / lado) * ancho + Math.floor((p[i]! - x) / lado)]!.push(i);
  return { p, lado, x, y, ancho, alto, casillas };
}

/* Girar (cos, sen), escalar por k y mover. */
interface Paso { k: number; cos: number; sen: number; x: number; y: number }

/**
 * Qué parte de los puntos de `a`, llevados con `t` a donde está `b`, se encuentran en `b`, de 0 a 1.
 * `unidad` es lo que vale allí una unidad del papel del modelo.
 */
function cubierto(a: number[], t: Paso, b: Rejilla, unidad: number, salto: number): number {
  const { p, lado, ancho, alto, casillas } = b, radio = LEJOS * unidad;
  let total = 0;
  for (let i = 0; i < a.length; i += 4 * salto) {
    const x = (a[i]! * t.cos - a[i + 1]! * t.sen) * t.k + t.x, y = (a[i]! * t.sen + a[i + 1]! * t.cos) * t.k + t.y;
    const dx = a[i + 2]! * t.cos - a[i + 3]! * t.sen, dy = a[i + 2]! * t.sen + a[i + 3]! * t.cos;
    const x1 = Math.min(ancho - 1, Math.floor((x + radio - b.x) / lado)), y1 = Math.min(alto - 1, Math.floor((y + radio - b.y) / lado));
    let mejor = 0;
    for (let cy = Math.max(0, Math.floor((y - radio - b.y) / lado)); cy <= y1 && mejor < 1; cy++) {
      for (let cx = Math.max(0, Math.floor((x - radio - b.x) / lado)); cx <= x1 && mejor < 1; cx++) {
        for (const k of casillas[cy * ancho + cx]!) {
          const ex = p[k]! - x, ey = p[k + 1]! - y;
          if (ex >= radio || ex <= -radio || ey >= radio || ey <= -radio) continue;
          const d = Math.sqrt(ex * ex + ey * ey) / unidad;
          if (d >= LEJOS) continue;
          const cerca = d <= CERCA ? 1 : (LEJOS - d) / (LEJOS - CERCA);
          if (cerca <= mejor) continue;
          /* Un punto suelto no tiene dirección: vale cualquiera. */
          const va = (dx || dy) && (p[k + 2] || p[k + 3]) ? Math.abs(dx * p[k + 2]! + dy * p[k + 3]!) : 1;
          const v = cerca * Math.max(0, Math.min(1, (va - 0.65) / 0.3));
          if (v > mejor) mejor = v;
        }
      }
    }
    total += mejor;
  }
  return total / Math.ceil(a.length / 4 / salto);
}

interface Caja { x: number; y: number; lado: number; ancho: number; alto: number }
function caja(p: number[]): Caja {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let i = 0; i < p.length; i += 4) {
    x0 = Math.min(x0, p[i]!); x1 = Math.max(x1, p[i]!);
    y0 = Math.min(y0, p[i + 1]!); y1 = Math.max(y1, p[i + 1]!);
  }
  return { x: (x0 + x1) / 2, y: (y0 + y1) / 2, lado: Math.max(x1 - x0, y1 - y0), ancho: x1 - x0, alto: y1 - y0 };
}
/* El centro de gravedad y lo desperdigado que está. */
function peso(p: number[]): Pick<Caja, 'x' | 'y' | 'lado'> {
  const n = p.length / 4;
  let x = 0, y = 0, r = 0;
  for (let i = 0; i < p.length; i += 4) { x += p[i]! / n; y += p[i + 1]! / n; }
  for (let i = 0; i < p.length; i += 4) r += ((p[i]! - x) ** 2 + (p[i + 1]! - y) ** 2) / n;
  return { x, y, lado: Math.sqrt(r) };
}

/** Cómo poner el dibujo sobre el modelo: girarlo `giro` grados sobre (x, y) y luego x' = x·s + dx. */
export interface Ajuste { n: number; s: number; dx: number; dy: number; giro: number; x: number; y: number }

export function comparar(dibujo: Trazo[], reto: Reto): Ajuste {
  const nada = { n: 0, s: 1, dx: 0, dy: 0, giro: 0, x: 0, y: 0 };
  if (!dibujo.length) return nada;
  const largoDe = (trazos: Trazo[]) => trazos.reduce((n, { p }) => {
    for (let i = 2; i < p.length; i += 2) n += Math.hypot(p[i]! - p[i - 2]!, p[i + 1]! - p[i - 1]!);
    return n;
  }, 0);
  const original = modelo(reto), delModelo = largoDe(original);
  const m = pocos(muestras(original, Math.max(PASO, delModelo / PUNTOS))), cm = caja(m);
  const largo = largoDe(dibujo);
  /* Lo que ocupa, de un primer reparto; con eso se sabe cada cuánto tomar los puntos. */
  const bruto = caja(muestras(dibujo, Math.max(PASO / 2, largo / PUNTOS)));
  /* Un punto o una marquita no es un dibujo. */
  if (bruto.lado < 60) return nada;
  const u = bruto.lado / cm.lado, paso = Math.max(PASO * u, largo / 4000);
  const unicos = sinRepasos(muestras(dibujo, paso), paso, REPASO * u);
  const fino = pocos(unicos), suyo = caja(fino), unico = (unicos.length / 4) * paso;
  const enModelo = rejilla(m, LEJOS), enDibujo = rejilla(fino, LEJOS * u);

  /* Lejos del sitio bueno se mira uno de cada tres puntos; al afinar, todos. */
  let giro = 0, salto = 3, suelo = 0;
  const probar = (s: number, dx: number, dy: number): number => {
    const a = (giro * Math.PI) / 180, cos = Math.cos(a), sen = Math.sin(a);
    /* De ida, el dibujo se gira sobre su centro, se escala y se mueve; de vuelta, el modelo al revés. */
    const gx = suyo.x - suyo.x * cos + suyo.y * sen, gy = suyo.y - suyo.x * sen - suyo.y * cos;
    const ida = { k: s, cos, sen, x: gx * s + dx, y: gy * s + dy };
    const vx = dx / s + gx, vy = dy / s + gy;
    const vuelta = { k: 1 / s, cos, sen: -sen, x: -(vx * cos + vy * sen), y: vx * sen - vy * cos };
    const del = cubierto(m, vuelta, enDibujo, 1 / s, salto);
    if (!del) return 0;
    const tope = Math.min(1, (SOBRA * delModelo) / (unico * s));
    /* Ni con todo lo suyo en su sitio llegaría a lo que ya hay: no se mira. */
    if ((2 * del * tope) / (del + tope) <= suelo) return 0;
    const deLoSuyo = cubierto(fino, ida, enModelo, 1, salto) * tope;
    return (2 * del * deLoSuyo) / (del + deLoSuyo || 1);
  };

  /* Se empieza de tres sitios (por la caja, por el peso y tal cual) y se va afinando. */
  const desde = (a: Pick<Caja, 'x' | 'y' | 'lado'>, b: Pick<Caja, 'x' | 'y' | 'lado'>) => [b.lado / a.lado, b.x - (a.x * b.lado) / a.lado, b.y - (a.y * b.lado) / a.lado] as const;
  let mejor: readonly [number, number, number] = [1, 0, 0], nota = -1;
  const mirar = (c: readonly [number, number, number]) => {
    /* Ni encogido ni estirado sin medida. */
    const lado = suyo.lado * c[0];
    if (lado < cm.lado * 0.25 || lado > cm.lado * 1.6) return false;
    suelo = nota;
    const v = probar(...c);
    if (v <= nota + 1e-9) return false;
    nota = v;
    mejor = c;
    return true;
  };
  mirar(desde(suyo, cm));
  mirar(desde(peso(fino), peso(m)));
  mirar([1, 0, 0]);
  if (nota < 0) return nada;
  const afinar = (pasos: readonly (readonly [number, number])[]) => {
    for (const [paso, escala] of pasos) {
      for (let vuelta = 0, sigue = true; sigue && vuelta < 4; vuelta++) {
      const [s, dx, dy] = mejor;
      /* La escala, sin mover el centro. */
      const escalar = (k: number) => [s * k, dx + suyo.x * s * (1 - k), dy + suyo.y * s * (1 - k)] as const;
      sigue = [[s, dx + paso, dy], [s, dx - paso, dy], [s, dx, dy + paso], [s, dx, dy - paso], escalar(1 + escala), escalar(1 - escala)]
        .map((c) => mirar(c as [number, number, number])).some(Boolean);
      }
    }
  };
  const fina = [[14, 0.024], [6, 0.01]] as const;
  afinar([[60, 0.1], [30, 0.05]]);
  /* Desde aquí, con todos los puntos: la nota se vuelve a contar. */
  const contar = () => {
    salto = 1;
    suelo = 0;
    nota = probar(...mejor);
  };
  contar();
  afinar(fina);

  /* Los giros se prueban solo donde ha quedado mejor, y se afina el que más gane. */
  const [s0, dx0, dy0] = mejor;
  let cual = 0, suNota = 0;
  suelo = nota * 0.8;
  for (const g of GIROS) {
    giro = g;
    const v = probar(s0, dx0, dy0);
    if (v > suNota) { suNota = v; cual = g; }
  }
  /* Si de entrada queda muy por debajo, ni se intenta. */
  if (suNota > nota * 0.8) {
    const sinGirar = { nota, mejor };
    giro = cual;
    nota = suNota;
    afinar(fina);
    if (nota <= sinGirar.nota) {
      ({ nota, mejor } = sinGirar);
      giro = 0;
    }
  } else giro = 0;
  const [s, dx, dy] = mejor;
  /* La potencia separa lo parecido de lo que solo coincide a ratos. */
  return { n: Math.round(100 * Math.min(1, nota) ** 1.5), s, dx, dy, giro, x: suyo.x, y: suyo.y };
}

/* Comparar cuesta: se guarda por jugada. La pantalla la prepara al llegar, y así no se juntan
   todas al puntuar. */
const sabidos = new WeakMap<Jugada, { reto: string; n: number }>();
export function parecido(jugada: Jugada, reto: Reto): number {
  const cual = `${reto.dibujo}${reto.espejo}`;
  let sabido = sabidos.get(jugada);
  if (sabido?.reto !== cual) sabidos.set(jugada, sabido = { reto: cual, n: comparar(jugada.trazos, reto).n });
  return sabido.n;
}

export const calcado: Puro & { prepara(jugada: Jugada, reto: Reto): void } = {
  prepara: (j, reto) => { parecido(j, reto); },
  /* Las veces pares sale uno de la primera mitad y las impares de la segunda: al repetir, otro. */
  reto(azar, vez) {
    const mitad = DIBUJOS.length / 2;
    return { dibujo: (vez % 2) * mitad + Math.min(mitad - 1, Math.floor(azar() * mitad)), espejo: azar() < 0.5 };
  },
  nota: (j, reto) => -parecido(j, reto),
  texto: (j, reto) => `${parecido(j, reto)} % igual`,
  valida: (j): j is Jugada => typeof j === 'object' && j !== null
    && validaTrazos((j as Jugada).trazos, MAXIMO) && (j as Jugada).trazos.length > 0,
  frase: () => 'Míralo bien y dibújalo de memoria.',
  limite: () => VE_AYUDA_MS + DIBUJA_MS + 5000,
};
