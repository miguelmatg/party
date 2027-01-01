/* «Moscas»: aplastar moscas sin tocar a las abejas. La parte sin página, para probarla. */
import type { Juego } from './tipos.ts';

export interface Reto { semilla: number; abejas: number; lugar: number }
export interface Jugada { moscas: number; abejas: number; ms: number }
type Puro = Pick<Juego<Reto, Jugada>, 'reto' | 'nota' | 'texto' | 'valida' | 'frase' | 'limite'>;

export const BICHOS = 35, SITIOS = 12;
export const DURA = 20000;
const PRIMERO = 400, CADA = 530;
export const ENTRE_GOLPES = 250;
/** La abeja no pica recién salida. */
export const GRACIA = 150;

/** Lo que cambia con la ayuda: cuánto se quedan, radio del golpe (en anchos) e hinchazón de la mano. */
export const medidas = (ayuda: boolean) => (ayuda ? { dura: 1.5, radio: 0.15, castigo: 500 } : { dura: 1, radio: 0.11, castigo: 1000 });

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

export interface Bicho { abeja: boolean; sitio: number; sale: number; dura: number }

/** Los `n` primeros bichos. Los sitios son los mismos con ayuda y sin ella. */
export function bichos(reto: Reto, ayuda: boolean, n = BICHOS): Bicho[] {
  const azar = sorteo(reto.semilla);
  const al = (k: number) => Math.floor(azar() * k);
  /* Abejas: nunca entre los tres primeros ni dos seguidas. Se sortean huecos y se separan. */
  const huecos = Array.from({ length: n - 2 - reto.abejas }, (_, i) => i);
  const elegidos: number[] = [];
  while (elegidos.length < reto.abejas) elegidos.push(huecos.splice(al(huecos.length), 1)[0]!);
  const abejas = elegidos.sort((a, b) => a - b).map((h, j) => h + j + 3);
  const final = reto.abejas > 4 ? 900 : 1000;
  const libre: number[] = Array(SITIOS).fill(0);
  return Array.from({ length: n }, (_, i) => {
    const sale = PRIMERO + CADA * i;
    const dura = Math.round(1600 - (1600 - final) * (i / (BICHOS - 1)));
    const sitios = libre.map((_, s) => s).filter((s) => libre[s]! <= sale);
    const sitio = sitios[al(sitios.length)]!;
    libre[sitio] = sale + dura * medidas(true).dura;
    return { abeja: abejas.indexOf(i) >= 0, sitio, sale, dura: Math.round(dura * medidas(ayuda).dura) };
  });
}

/** El centro de un sitio, de 0 a 1 en cada eje: 3 columnas y 4 filas. */
export const centro = (sitio: number): [number, number] => [(sitio % 3 + 0.5) / 3, (Math.floor(sitio / 3) + 0.5) / 4];

export interface Estado {
  /** Índices de los bichos golpeados. */
  dados: number[];
  /** Lo que se ha tardado en las moscas, sumado. */
  suma: number;
  /** Hasta cuándo está hinchada la mano. */
  castigo: number;
}

/**
 * Un golpe en (x, y), en píxeles de un tablero de `ancho`×`alto`, a los `t` ms. Devuelve el mismo
 * estado si no le da a nada, y el índice del golpeado.
 */
export function golpe(lista: Bicho[], estado: Estado, ayuda: boolean, t: number, x: number, y: number, ancho: number, alto: number): { estado: Estado; dado: number } {
  const m = medidas(ayuda);
  let dado = -1, cerca = m.radio * ancho;
  lista.forEach((b, i) => {
    if (t < b.sale + (b.abeja ? GRACIA : 0) || t >= b.sale + b.dura || estado.dados.indexOf(i) >= 0) return;
    const [cx, cy] = centro(b.sitio);
    const d = Math.hypot(x - cx * ancho, y - cy * alto);
    if (d <= cerca) { dado = i; cerca = d; }
  });
  if (dado < 0 || t < estado.castigo || t >= DURA) return { estado, dado: -1 };
  const b = lista[dado]!;
  return {
    dado,
    estado: {
      dados: estado.dados.concat(dado),
      suma: estado.suma + (b.abeja ? 0 : Math.round(t - b.sale)),
      castigo: b.abeja ? Math.round(t) + m.castigo : estado.castigo,
    },
  };
}

export function cuenta(lista: Bicho[], estado: Estado): Jugada {
  const abejas = estado.dados.filter((i) => lista[i]?.abeja).length;
  const moscas = estado.dados.length - abejas;
  return { moscas, abejas, ms: moscas ? Math.round(estado.suma / moscas) : 0 };
}

export const puntos = (j: Jugada) => j.moscas - 2 * j.abejas;
const varios = (n: number, uno: string) => `${n} ${uno}${Math.abs(n) === 1 ? '' : 's'}`;
const entero = (x: unknown, max: number) => Number.isInteger(x) && (x as number) >= 0 && (x as number) <= max;

export const moscas: Puro = {
  reto: (azar, vez) => ({ semilla: Math.floor(azar() * 1e9), abejas: vez === 0 ? 4 : 8, lugar: vez % 3 }),
  /* Primero los puntos; con los mismos, quien va más rápido. */
  nota: (j) => -puntos(j) * 1000 + Math.round(j.ms / 10),
  texto: (j) => (j.abejas ? `${varios(puntos(j), 'punto')} · ${varios(j.moscas, 'mosca')}, ${varios(j.abejas, 'abeja')}` : varios(j.moscas, 'mosca')),
  valida(j): j is Jugada {
    const x = j as Jugada | null;
    return !!x && typeof x === 'object' && entero(x.moscas, BICHOS - 4) && entero(x.abejas, 8) && entero(x.ms, 2400);
  },
  frase: () => 'Aplasta moscas. ¡A la abeja, no!',
  limite: () => 23000,
};
