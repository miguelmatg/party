/* «Penaltis»: cinco tiros a una portería de tres huecos. La parte sin página, para probarla. */
import type { Desenlace, Juego, JugadaDuelo } from './tipos.ts';

/** Hueco: 0 izquierda, 1 centro, 2 derecha (visto en la tele). */
export type Hueco = 0 | 1 | 2;
/** Lo que se usa si alguien no elige. */
export interface Reto { tiros: Hueco[]; paradas: Hueco[] }
/** Quien tira: sus tiros, en orden. Quien para: sus cinco estiradas. Puede venir a medias. */
export type Jugada = Hueco[];

type Puro = Pick<Juego<Reto, Jugada>, 'reto' | 'nota' | 'texto' | 'valida' | 'frase' | 'limite'>
  & Required<Pick<Juego<Reto, Jugada>, 'resolver' | 'revelado'>>;

export const TIROS = 5, PARAR = 2;
export const ELIGE_MS = 20000;
/* El revelado: entrada, cada tiro (con sus momentos) y el final. */
export const ENTRA_MS = 1200, CORRE_MS = 900, VUELA_MS = 1400, MARCA_MS = 1850, TIRO_MS = 2700;
/** Lo que se alarga el suspense de un tiro que puede decidirlo. */
export const EXTRA_MS = 800;
export const FINAL_MS = 2200;

/** Cuántos tiros le tocan a quien hace el número `indice` de `n` que tiran. */
export const cuantos = (n: number, indice: number) => Math.ceil((TIROS - indice) / n);

export interface Tiro {
  /** Índice de quien tira. */
  de: number;
  tira: Hueco;
  para: Hueco;
  gol: boolean;
}

/** Los tiros que se llegan a ver: se corta en cuanto está decidido. */
export function tiros(jugadas: JugadaDuelo<Jugada>[], reto: Reto): Tiro[] {
  const portero = jugadas.filter((j) => j.papel.equipo === 0)[0];
  const n = Math.max(1, jugadas[0]?.papel.tamanos[1] ?? 1);
  const r: Tiro[] = [];
  let paradas = 0;
  for (let i = 0; i < TIROS && paradas < PARAR && paradas + TIROS - i >= PARAR; i++) {
    const de = i % n;
    const quien = jugadas.filter((j) => j.papel.equipo === 1 && j.papel.indice === de)[0];
    const tira = quien?.jugada?.[Math.floor(i / n)] ?? reto.tiros[i]!;
    const para = portero?.jugada?.[i] ?? reto.paradas[i]!;
    if (tira === para) paradas++;
    r.push({ de, tira, para, gol: tira !== para });
  }
  return r;
}

export function resolver(jugadas: JugadaDuelo<Jugada>[], reto: Reto): Desenlace {
  const t = tiros(jugadas, reto);
  const paradas = t.filter((x) => !x.gol).length;
  const textos: Record<string, string> = {};
  for (const j of jugadas) {
    if (j.papel.equipo === 0) {
      textos[j.id] = `Ha parado ${paradas}`;
      continue;
    }
    const suyos = t.filter((x) => x.de === j.papel.indice);
    const goles = suyos.filter((x) => x.gol).length;
    textos[j.id] = suyos.length ? `${goles} ${goles === 1 ? 'gol' : 'goles'} de ${suyos.length}` : 'No ha hecho falta';
  }
  return { gana: paradas >= PARAR ? 0 : 1, textos };
}

/** Cuándo empieza cada tiro y cuánto suspense de más lleva. */
export function horario(t: Tiro[]): { empieza: number; extra: number }[] {
  let ahora = ENTRA_MS;
  let paradas = 0;
  return t.map((x, i) => {
    /* Con una parada más, o con un gol más, se acabaría: salga lo que salga. */
    const puede = paradas + 1 >= PARAR || paradas + TIROS - i - 1 < PARAR;
    if (!x.gol) paradas++;
    const h = { empieza: ahora, extra: puede ? EXTRA_MS : 0 };
    ahora += TIRO_MS + h.extra;
    return h;
  });
}

const hueco = (azar: () => number) => Math.min(2, Math.floor(azar() * 3)) as Hueco;
const cinco = (azar: () => number) => [0, 1, 2, 3, 4].map(() => hueco(azar));

export const penaltis: Puro = {
  reto: (azar) => ({ tiros: cinco(azar), paradas: cinco(azar) }),
  /* No se usa: lo decide `resolver`. */
  nota: () => 0,
  texto: (j) => (j.length === 1 ? '1 elegido' : `${j.length} elegidos`),
  valida: (j): j is Jugada => Array.isArray(j) && j.length >= 1 && j.length <= TIROS
    && Array.from(j).every((h) => h === 0 || h === 1 || h === 2),
  frase: () => 'Cinco penaltis. Con dos paradas gana la portería.',
  /* Un margen para que llegue lo que el móvil manda al agotarse su tiempo. */
  limite: () => ELIGE_MS + 2000,
  resolver,
  revelado: (jugadas, reto) => {
    const h = horario(tiros(jugadas, reto));
    const ultimo = h[h.length - 1]!;
    return ultimo.empieza + TIRO_MS + ultimo.extra + FINAL_MS;
  },
};
