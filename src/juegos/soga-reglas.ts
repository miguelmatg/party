/* «La soga»: el botón de cada móvil se enciende y hay que tocar; apagado, se resbala.
   La parte sin página, para probarla. */
import type { Desenlace, Juego, JugadaDuelo } from './tipos.ts';

export type Nivel = 0 | 1 | 2;
export interface Reto { nivel: Nivel; semilla: number }
/** La fuerza de cada tramo, de 0 a 100. */
export interface Jugada { tramos: number[] }
/** Lo que ve la pantalla mientras se juega: `k`, los tramos ya cerrados, y si el último toque ha tirado. */
export interface Vivo extends Jugada { k: number; tira: boolean }

export const TRAMOS = 5;
export const TRAMO = 4000;
export const DURA = TRAMOS * TRAMO;
/** Cada cuánto se enciende el botón en cada tramo, en el nivel medio. */
export const RITMO = [1300, 1100, 950, 800, 650];
const NIVEL = [1.2, 1, 0.88];
/** Las muescas que vale cada tramo. */
export const PESOS = [1, 1, 1, 1, 2];
/** Lo que tarda el móvil en enterarse de un toque (de 30 a 80 ms): se le descuenta. */
export const RETARDO = 50;
/** Entre mensajes en vivo. */
export const CADA = 500;
export const CAE_MS = 2500;

/* Qué parte del ciclo está encendido, cuánto bloquea resbalar, hasta cuándo un toque vale entero y
   cuánto vale el más tardío. */
export const NORMAL = { parte: 0.45, bloqueo: 700, plena: 180, piso: 0.5, gracia: RETARDO };
export const AYUDA = { parte: 0.7, bloqueo: 250, plena: 600, piso: 0.75, gracia: 200 };
export const MINIMO = 330;
export const SEGUIDOS = 1400;

export interface Luz { ini: number; fin: number; tramo: number; falso?: boolean }

const azares = (semilla: number) => {
  let s = (semilla % 2147483646) + 1;
  return () => (s = (s * 48271) % 2147483647) / 2147483647;
};

/**
 * Los encendidos de una tanda. Cada ciclo es un rato apagado y otro encendido, al final. El mismo
 * reto da los mismos ciclos a todos; la ayuda solo los enciende antes, y les quita los de mentira.
 * En la práctica, al ritmo lento y sin fin.
 */
export function calendario({ nivel, semilla }: Reto, ayuda: boolean, practica = false): Luz[] {
  const { parte } = ayuda ? AYUDA : NORMAL;
  const r = azares(semilla);
  const luces: Luz[] = [];
  for (let t = 0; practica ? luces.length < 600 : t < DURA;) {
    const tramo = practica ? 0 : Math.floor(t / TRAMO);
    const ciclo = Math.round(RITMO[tramo]! * NIVEL[nivel]! * (0.92 + 0.16 * r()));
    t += ciclo;
    if (!practica && t > DURA) break;
    const ini = t - Math.round(Math.max(MINIMO, ciclo * parte));
    luces.push({ ini, fin: t, tramo: practica ? 0 : Math.floor(ini / TRAMO) });
  }
  /* En difícil, tres de mentira: uno en cada uno de los tramos de en medio, nunca dos seguidos. */
  if (nivel === 2 && !ayuda && !practica) {
    let antes = -2;
    for (let tramo = 1; tramo <= 3; tramo++) {
      const de = luces.map((_, i) => i).filter((i) => luces[i]!.tramo === tramo && i > antes + 1);
      antes = de[Math.floor(r() * de.length)]!;
      luces[antes]!.falso = true;
    }
  }
  return luces;
}

/**
 * Juzga los toques, en orden, por su instante. `golpes`: lo que ha valido cada uno; positivo si
 * tira, −1 si resbala y 0 si llega con el botón bloqueado. `libre`: hasta cuándo lo está, y los
 * encendidos que empiecen antes se pierden. `usadas`: los encendidos ya aprovechados.
 */
export function juzga(toques: readonly number[], luces: readonly Luz[], ayuda: boolean) {
  const { bloqueo, plena, piso, gracia } = ayuda ? AYUDA : NORMAL;
  const usadas: Record<number, boolean> = {};
  const suma = [0, 0, 0, 0, 0];
  /* `pierde`: los encendidos que empiezan antes se han perdido. Con ayuda, un resbalón suelto
     bloquea poco y no cuesta el siguiente; dos seguidos ya son aporrear y van como sin ella. */
  let libre = 0, pierde = 0, castigo = bloqueo, resbalon = -SEGUIDOS, i = 0;
  const golpes = toques.map((t) => {
    /* Quien sigue dando con el botón bloqueado vuelve a empezar la espera. */
    if (t < libre) {
      libre = t + castigo;
      if (pierde) pierde = libre;
      return 0;
    }
    while (i < luces.length && luces[i]!.fin + gracia < t) i++;
    const l = luces[i];
    if (!l || t < l.ini || l.falso || usadas[i] || l.ini < pierde) {
      const aporrea = !ayuda || t - resbalon < SEGUIDOS;
      castigo = aporrea ? NORMAL.bloqueo : bloqueo;
      libre = t + castigo;
      resbalon = t;
      if (aporrea) pierde = libre;
      return -1;
    }
    usadas[i] = true;
    const tarde = Math.max(0, t - RETARDO - l.ini - plena), resto = Math.max(1, l.fin - l.ini - plena);
    const vale = 1 - (1 - piso) * Math.min(1, tarde / resto);
    suma[l.tramo] = suma[l.tramo]! + vale;
    return vale;
  });
  const de = [0, 0, 0, 0, 0];
  for (const l of luces) if (!l.falso) de[l.tramo] = de[l.tramo]! + 1;
  const tramos = suma.map((s, k) => (de[k] ? Math.min(100, Math.round((100 * s) / de[k]!)) : 0));
  return { golpes, tramos, usadas, libre, pierde };
}

/** Cuántos tramos están ya cerrados en el instante `t`: no queda ningún encendido suyo por tocar. */
export function cerrados(luces: readonly Luz[], t: number): number {
  const fin = [0, 0, 0, 0, 0];
  for (const l of luces) fin[l.tramo] = Math.max(fin[l.tramo]!, l.fin + AYUDA.gracia);
  let k = 0;
  while (k < TRAMOS && t >= fin[k]!) k++;
  return k;
}

/** La media de un equipo; quien no manda nada cuenta como 0. */
export function media(fuerzas: readonly number[]): number {
  return fuerzas.length ? fuerzas.reduce((a, b) => a + b, 0) / fuerzas.length : 0;
}

/** De 0 a 100: la fuerza de toda la tanda. */
export const fuerza = (tramos: readonly number[]) => Math.round(media(tramos));

/**
 * Cómo va la cuerda tras los `n` primeros tramos. `equipos`: los tramos de cada persona de cada uno.
 * `pos`: muescas, negativo hacia el equipo 0. `ganan`: quién se llevó cada tramo (null, empate).
 */
export function marcha(equipos: readonly [readonly number[][], readonly number[][]], n = TRAMOS) {
  const de = (e: 0 | 1, k: number) => media(equipos[e].map((t) => t[k] ?? 0));
  const ganan: (0 | 1 | null)[] = [];
  let pos = 0, suma = 0;
  for (let k = 0; k < n; k++) {
    const d = de(1, k) - de(0, k);
    const gana = Math.abs(d) < 2 ? null : d > 0 ? 1 : 0;
    ganan.push(gana);
    if (gana !== null) pos += gana ? PESOS[k]! : -PESOS[k]!;
    suma += d;
  }
  /* En medio, quien más ha sumado; empatados, quien cayó en la casilla. */
  const gana: 0 | 1 = (pos || (Math.abs(suma) < 1e-6 ? 0 : suma)) > 0 ? 1 : 0;
  return { ganan, pos, gana };
}

const tramosValidos = (t: unknown) => Array.isArray(t) && t.length === TRAMOS
  && t.every((f) => typeof f === 'number' && Number.isInteger(f) && f >= 0 && f <= 100);

/* Quien ha salido de la sala no cuenta en la media: la tele tampoco lo pinta. */
function resolver(todas: JugadaDuelo<Jugada>[]): Desenlace {
  const jugadas = todas.filter((j) => !j.fuera);
  const de = (e: 0 | 1) => jugadas.filter((j) => j.papel.equipo === e).map((j) => j.jugada?.tramos ?? []);
  const textos: Record<string, string> = {};
  for (const j of jugadas) textos[j.id] = j.jugada ? `Fuerza ${fuerza(j.jugada.tramos)}` : 'No ha tirado';
  return { gana: marcha([de(0), de(1)]).gana, textos };
}

type Puro = Pick<Juego<Reto, Jugada>, 'nota' | 'texto' | 'valida' | 'frase' | 'limite' | 'resolver' | 'revelado' | 'validaVivo' | 'deVivo'>
  & { reto(azar: () => number, vez: number, nivel?: Nivel): Reto };

export const soga: Puro = {
  reto: (azar, _vez, nivel = 1) => ({ nivel, semilla: Math.floor(azar() * 2147483646) }),
  nota: (j) => -fuerza(j.tramos),
  texto: (j) => `Fuerza ${fuerza(j.tramos)}`,
  valida: (j): j is Jugada => !!j && typeof j === 'object' && tramosValidos((j as Jugada).tramos),
  validaVivo: (d) => {
    const v = d as Vivo;
    return !!d && typeof d === 'object' && tramosValidos(v.tramos) && typeof v.tira === 'boolean' && Number.isInteger(v.k) && v.k >= 0 && v.k <= TRAMOS;
  },
  /* Para quien se queda sin mandar la jugada (móvil bloqueado): lo último que se vio de él. */
  deVivo: (d) => ({ tramos: (d as Vivo).tramos }),
  frase: () => 'Toca solo cuando el botón se encienda. ¡Tira!',
  limite: () => DURA + 5000,
  resolver,
  revelado: () => CAE_MS,
};
