/* «Vaqueros»: tres duelos; gana quien toca antes al sonar la campana. La parte sin página. */
import type { Desenlace, Juego, JugadaDuelo } from './tipos.ts';

/** `en`: cuándo pasa el amago para cada equipo, en ms desde que empieza su duelo. */
export interface Amago { que: 'gallina' | 'planta'; en: [number, number] }
/** `esperas[equipo][duelo]`: lo que tarda la campana. `amagos` va vacío la primera vez. */
export interface Reto { esperas: [number[], number[]]; amagos: Amago[] }
/** Una por duelo: −1 si se adelanta; si no, ms desde la señal (1300: sin tocar). */
export type Jugada = number[];

type Puro = Pick<Juego<Reto, Jugada>, 'reto' | 'nota' | 'texto' | 'valida' | 'frase' | 'limite'>
  & Required<Pick<Juego<Reto, Jugada>, 'resolver' | 'revelado'>>;

export const DUELOS = 3, DUELO_MS = 5500, ENTREGA_MS = DUELOS * DUELO_MS;
export const MINIMO = 100, TOPE = 1300, TABLAS = 15;
export const ESPERA_MIN = 1600, ESPERA_MAX = 4200;
/* El revelado: entrada, cada duelo y el final. */
export const ENTRA_MS = 1000, TURNO_MS = 2400, FINAL_MS = 2000;

/** Lo que cuenta de un toque dado `ms` después de la señal. */
export function medida(ms: number, ayuda: boolean): number {
  if (ms < MINIMO) return -1;
  if (ms >= TOPE) return TOPE;
  return ayuda ? Math.max(240, Math.round(0.65 * ms)) : Math.round(ms);
}

export const segundos = (ms: number) => `${(ms / 1000).toFixed(2).replace('.', ',')} s`;

export interface Duelo {
  /** Lo de cada equipo. */
  ms: [number, number];
  /** null: tablas. */
  gana: 0 | 1 | null;
}

function duelo(a: number, b: number): Duelo {
  let gana: 0 | 1 | null;
  if (a < 0 || b < 0) gana = a < 0 && b < 0 ? null : a < 0 ? 1 : 0;
  else gana = Math.abs(a - b) <= TABLAS ? null : a < b ? 0 : 1;
  return { ms: [a, b], gana };
}

const de = (jugadas: JugadaDuelo<Jugada>[], equipo: 0 | 1) => jugadas.filter((j) => j.papel.equipo === equipo)[0];

/** Los duelos que se llegan a ver: se corta con dos ganados. Si solo un equipo ha jugado, todos son suyos. */
export function duelos(jugadas: JugadaDuelo<Jugada>[]): Duelo[] {
  const jugo = [!!de(jugadas, 0)?.jugada, !!de(jugadas, 1)?.jugada];
  const solo = jugo[0] === jugo[1] ? null : jugo[0] ? 0 : 1;
  const r: Duelo[] = [];
  const ganados = [0, 0];
  for (let i = 0; i < DUELOS && ganados[0]! < 2 && ganados[1]! < 2; i++) {
    const d = duelo(de(jugadas, 0)?.jugada?.[i] ?? TOPE, de(jugadas, 1)?.jugada?.[i] ?? TOPE);
    if (solo !== null) d.gana = solo;
    if (d.gana !== null) ganados[d.gana]!++;
    r.push(d);
  }
  return r;
}

function resumen(mios: number[], ganados: number): string {
  if (mios.every((ms) => ms < 0)) return 'Siempre se adelanta';
  const buenos = mios.filter((ms) => ms >= 0 && ms < TOPE);
  const cuantos = `${ganados} ${ganados === 1 ? 'duelo' : 'duelos'}`;
  return buenos.length ? `${cuantos} · ${segundos(buenos.reduce((a, b) => a + b, 0) / buenos.length)}` : cuantos;
}

export function resolver(jugadas: JugadaDuelo<Jugada>[]): Desenlace {
  const vistos = duelos(jugadas);
  const ganados = [0, 1].map((e) => vistos.filter((d) => d.gana === e).length);
  const suma = [0, 1].map((e) => vistos.reduce((s, d) => s + (d.ms[e]! < 0 ? TOPE : d.ms[e]!), 0));
  const gana: 0 | 1 = ganados[0] !== ganados[1] ? (ganados[0]! > ganados[1]! ? 0 : 1) : suma[1]! < suma[0]! ? 1 : 0;
  const textos: Record<string, string> = {};
  for (const j of jugadas) {
    const e = j.papel.equipo;
    textos[j.id] = resumen(vistos.map((d) => d.ms[e]), ganados[e]!);
  }
  return { gana, textos };
}

export const vaqueros: Puro = {
  reto: (azar, vez) => {
    const rango = ESPERA_MAX - ESPERA_MIN + 1;
    const hay: number[] = [];
    for (let i = 0; i < 2 * DUELOS; i++) {
      let n = Math.min(rango - 1, Math.floor(azar() * rango));
      /* Separadas: mirar el otro móvil no ayuda. */
      while (hay.some((m) => Math.abs(m - ESPERA_MIN - n) < 100)) n = (n + 137) % rango;
      hay.push(ESPERA_MIN + n);
    }
    const esperas: Reto['esperas'] = [hay.slice(0, DUELOS), hay.slice(DUELOS)];
    const amagos = !vez ? [] : [0, 1, 2].map((i): Amago => {
      const que = azar() < 0.5 ? 'gallina' : 'planta';
      const cuando = azar();
      const en = (e: 0 | 1) => 600 + Math.floor(cuando * (esperas[e][i]! - 1300));
      return { que, en: [en(0), en(1)] };
    });
    return { esperas, amagos };
  },
  /* No se usa: lo decide `resolver`. */
  nota: () => 0,
  texto: (j) => {
    const buenos = j.filter((ms) => ms >= 0 && ms < TOPE);
    return buenos.length ? segundos(Math.min(...buenos)) : j.every((ms) => ms < 0) ? 'Siempre se adelanta' : 'Sin disparar';
  },
  valida: (j): j is Jugada => Array.isArray(j) && j.length === DUELOS
    && Array.from(j).every((ms) => ms === -1 || (Number.isInteger(ms) && (ms as number) >= MINIMO && (ms as number) <= TOPE)),
  frase: () => 'Toca al salir la campana. ¡No te adelantes!',
  limite: () => 20000,
  resolver,
  revelado: (jugadas) => ENTRA_MS + duelos(jugadas).length * TURNO_MS + FINAL_MS,
};
