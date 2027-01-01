/* «Escondite»: uno se esconde en uno de nueve sitios y los demás miran en unos pocos.
   La parte sin página, para probarla. */
import type { Desenlace, Juego, JugadaDuelo } from './tipos.ts';

export const SITIOS = ['barril', 'carro', 'arbusto', 'pozo', 'puerta', 'tenderete', 'baúl', 'columna', 'caseta'];
/* Lo que aparece en un sitio sin nadie. */
export const BICHOS = ['nada', 'gato', 'gallina', 'raton'] as const;
export type Bicho = (typeof BICHOS)[number];

/** `sitio` y `orden` rellenan lo que no llegue; `bichos`, lo que hay en cada sitio vacío. */
export interface Reto { sitio: number; orden: number[]; bichos: Bicho[] }
/** Dónde se esconde (un sitio) o dónde mira (hasta cuatro). */
export type Jugada = number[];

export const TIEMPO = 15000;
/** Cuántos sitios mira quien busca: 4 si va solo; si son más, 5 entre todos (3 y 2, o 2, 2 y 1). */
export const cuantos = (n: number, indice: number) => (n < 2 ? 4 : n === 2 ? 3 - indice : indice < 2 ? 2 : 1);

const valida = (j: unknown): j is Jugada => Array.isArray(j) && j.length >= 1 && j.length <= 4
  && j.every((s, i) => Number.isInteger(s) && s >= 0 && s < SITIOS.length && j.indexOf(s) === i);

/** Dónde se esconde y dónde mira cada uno, ya con lo que faltaba. */
export function reparto(jugadas: JugadaDuelo<Jugada>[], reto: Reto) {
  const suyo = jugadas.filter((j) => j.papel.equipo === 0)[0];
  const sitio = suyo?.jugada?.[0] ?? reto.sitio;
  const busca = jugadas.filter((j) => j.papel.equipo === 1).sort((a, b) => a.papel.indice - b.papel.indice);
  const suyos = (j: JugadaDuelo<Jugada>) => (j.jugada ?? []).slice(0, cuantos(busca.length, j.papel.indice));
  const vistos = busca.reduce<number[]>((v, j) => v.concat(suyos(j)), []);
  const miran = busca.map((j) => {
    const n = cuantos(busca.length, j.papel.indice), sitios = suyos(j);
    /* Primero, donde no mire nadie; si no quedan, donde no mire esta persona. */
    for (const s of reto.orden.filter((s) => vistos.indexOf(s) < 0).concat(reto.orden)) {
      if (sitios.length >= n) break;
      if (sitios.indexOf(s) < 0) { sitios.push(s); vistos.push(s); }
    }
    return { id: j.id, sitios };
  });
  return { escondido: suyo?.id, sitio, miran, encontrado: miran.some((m) => m.sitios.indexOf(sitio) >= 0) };
}

export function resolver(jugadas: JugadaDuelo<Jugada>[], reto: Reto): Desenlace {
  const r = reparto(jugadas, reto);
  const textos: Record<string, string> = {};
  if (r.escondido !== undefined) textos[r.escondido] = r.encontrado ? 'Te han pillado' : 'No te han visto';
  for (const m of r.miran) textos[m.id] = m.sitios.indexOf(r.sitio) >= 0 ? '¡Pillado!' : 'Nada';
  return { gana: r.encontrado ? 1 : 0, textos };
}

export interface Paso {
  sitio: number;
  quienes: string[];
  /** Cuándo empieza a temblar y cuándo se abre, en ms. */
  tiembla: number; abre: number;
  sale: Bicho | 'escondido';
}

const ENTRADA = 1500, TIEMBLA = 900, MIRA = 900, SUSPENSE = 1800, FINAL = 3500;

/** El revelado: los sitios mirados de uno en uno, turnándose quienes buscan, y el del escondido el último. */
export function guion(jugadas: JugadaDuelo<Jugada>[], reto: Reto) {
  const r = reparto(jugadas, reto);
  const sitios: number[] = [];
  for (let k = 0; k < 4; k++) {
    for (const m of r.miran) {
      const s = m.sitios[k];
      if (s !== undefined && s !== r.sitio && sitios.indexOf(s) < 0) sitios.push(s);
    }
  }
  sitios.push(r.sitio);
  /* El temblor largo no delata: sale en el sitio del escondido, en la última mirada y en otra anterior. */
  const miradas = sitios.length - (r.encontrado ? 0 : 1);
  const otra = miradas > 1 ? reto.orden[0]! % (miradas - 1) : -1;
  let t = ENTRADA;
  const pasos: Paso[] = sitios.map((sitio, i) => {
    const largo = i === sitios.length - 1 || i === miradas - 1 || i === otra;
    const p: Paso = {
      sitio, tiembla: t, abre: t + (largo ? SUSPENSE : TIEMBLA),
      quienes: r.miran.filter((m) => m.sitios.indexOf(sitio) >= 0).map((m) => m.id),
      sale: sitio === r.sitio ? 'escondido' : reto.bichos[sitio] ?? 'nada',
    };
    t = p.abre + MIRA;
    return p;
  });
  return { ...r, pasos, total: pasos[pasos.length - 1]!.abre + FINAL };
}

/* Los nueve, revueltos. */
function revueltos(azar: () => number) {
  const v = SITIOS.map((_, i) => i);
  for (let i = v.length - 1; i > 0; i--) {
    const j = Math.floor(azar() * (i + 1));
    [v[i], v[j]] = [v[j]!, v[i]!];
  }
  return v;
}

type Puro = Pick<Juego<Reto, Jugada>, 'reto' | 'nota' | 'texto' | 'valida' | 'frase' | 'limite'>
  & { resolver: typeof resolver; revelado(jugadas: JugadaDuelo<Jugada>[], reto: Reto): number };

export const escondite: Puro = {
  reto: (azar) => ({
    sitio: Math.floor(azar() * SITIOS.length),
    orden: revueltos(azar),
    /* Qué sale en cada sitio si está vacío. */
    bichos: SITIOS.map(() => BICHOS[Math.floor(azar() * BICHOS.length)] ?? 'nada'),
  }),
  /* No hay puestos: gana quien diga `resolver`. */
  nota: () => 0,
  texto: () => '',
  valida,
  frase: () => 'Uno se esconde. Los demás, a buscar.',
  limite: () => TIEMPO + 2000,
  resolver,
  revelado: (jugadas, reto) => guion(jugadas, reto).total,
};
