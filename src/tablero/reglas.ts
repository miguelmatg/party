/*
 * Las reglas del Tablero (docs/tablero.md): funciones puras que cambian la partida que reciben
 * (ya es una copia). Las fases las lleva partida/reglas.ts. En el tablero, `puntos` son las monedas.
 */
import type { Formato, Papel } from '../juegos/tipos.ts';
import type { Jugador, Partida, Resultado } from '../partida/tipos.ts';
import { PUEBLO } from './pueblo.ts';
import type { Batalla, Carton, Ficha, Sorpresa, Tablero } from './tipos.ts';

type Azar = () => number;

export const INICIALES = 10;
export const POR_SALIDA = 10;
export const PRECIO_COPA = 30;
const POR_MONEDAS = 5;
const SALTO = 3;
/* La copa nueva sale al menos a estas casillas por delante. */
export const LEJOS = 6;
export const PREMIO_BINGO = 10;
const GANA_BATALLA = 10;
const PIERDE_BATALLA = -5;
const ACIERTA_VOTO = 2;
export const SORPRESAS: Sorpresa[] = ['robar', 'lluvia', 'copa', 'cambio'];
const N = PUEBLO.length;

const al = <T>(lista: readonly T[], azar: Azar): T => lista[Math.floor(azar() * lista.length)]!;

function barajar<T>(lista: readonly T[], azar: Azar): T[] {
  const l = lista.slice();
  for (let i = l.length - 1; i > 0; i--) {
    const j = Math.floor(azar() * (i + 1));
    [l[i], l[j]] = [l[j]!, l[i]!];
  }
  return l;
}

const DEL_1_AL_10 = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

export function cartonNuevo(jugadores: number, azar: Azar): Carton {
  const cuantos = jugadores >= 6 ? 6 : jugadores >= 4 ? 4 : 3;
  return { numeros: barajar(DEL_1_AL_10, azar).slice(0, cuantos).sort((a, b) => a - b), marcados: [], bloqueado: false };
}

export const fichaNueva = (jugadores: number, azar: Azar): Ficha => ({ casilla: 0, copas: 0, carton: cartonNuevo(jugadores, azar) });

/* Nunca la Salida. */
function sitioCopa(desde: number, actual: number, azar: Azar): number {
  const libres: number[] = [];
  for (let d = LEJOS; d < N; d++) {
    const c = (desde + d) % N;
    if (c !== 0 && c !== actual) libres.push(c);
  }
  return al(libres, azar);
}

/** El tablero recién puesto: todos en la Salida con 10 monedas. La primera ronda, al azar. */
export function empezar(p: Partida, azar: Azar) {
  /* Cada número, las mismas veces (uno arriba o abajo). */
  const bolsa = barajar(DEL_1_AL_10, azar);
  const repartidos = barajar(PUEBLO.slice(1).map((_, i) => bolsa[i % 10]!), azar);
  const fichas: Record<string, Ficha> = {};
  for (const j of p.jugadores) {
    fichas[j.id] = fichaNueva(p.jugadores.length, azar);
    j.puntos = INICIALES;
  }
  p.tab = {
    meta: p.copas, ronda: 1, orden: barajar(p.jugadores.map((j) => j.id), azar), turnoDe: 0, tirada: 0,
    copa: sitioCopa(0, 0, azar), numeros: [0].concat(repartidos), cantados: [], ultimo: [], fichas, pasos: [], batalla: null, bingo: null,
  };
}

/* Cambia las monedas sin bajar de 0 y lo apunta. */
function cobrar(p: Partida, id: string, n: number) {
  const j = p.jugadores.find((x) => x.id === id)!;
  const antes = j.puntos;
  j.puntos = Math.max(0, antes + n);
  if (j.puntos !== antes) p.tab!.pasos.push({ t: 'monedas', id, n: j.puntos - antes, total: j.puntos });
}

interface Movimiento { p: Partida; id: string; azar: Azar; comprada: boolean; formatos?: readonly Formato[] }

export const ganador = (t: Tablero) => Object.keys(t.fichas).find((id) => t.fichas[id]!.copas >= t.meta);

/* Anda `n` casillas (negativo, hacia atrás: ni Salida ni copa). Parte el paso donde pasa algo.
   Dice si con esto se ha acabado la partida. */
function andar(m: Movimiento, n: number): boolean {
  const { p, id, azar } = m;
  const t = p.tab!;
  const f = t.fichas[id]!;
  const sentido = n < 0 ? -1 : 1;
  let de = f.casilla;
  let dados = 0;
  const apuntar = () => {
    if (dados) t.pasos.push({ t: 'anda', id, de, n: dados * sentido });
    de = f.casilla;
    dados = 0;
  };
  for (let i = 0; i < n * sentido; i++) {
    f.casilla = (f.casilla + sentido + N) % N;
    dados++;
    if (sentido < 0) continue;
    if (f.casilla === 0) {
      apuntar();
      cobrar(p, id, POR_SALIDA);
    }
    if (f.casilla === t.copa && !m.comprada && p.jugadores.find((j) => j.id === id)!.puntos >= PRECIO_COPA) {
      apuntar();
      m.comprada = true;
      cobrar(p, id, -PRECIO_COPA);
      f.copas++;
      t.pasos.push({ t: 'copa', id, casilla: f.casilla, total: f.copas });
      if (f.copas >= t.meta) return true;
      mudar(t, f.casilla, azar);
    }
  }
  apuntar();
  return false;
}

function mudar(t: Tablero, desde: number, azar: Azar) {
  t.copa = sitioCopa(desde, t.copa, azar);
  t.pasos.push({ t: 'mudanza', a: t.copa });
}

function sorpresa(m: Movimiento) {
  const { p, id, azar } = m;
  const t = p.tab!;
  const cual = al(SORPRESAS, azar);
  const otros = p.jugadores.filter((j) => j.id !== id);
  let otro: Jugador | undefined;
  if (cual === 'robar' && otros.length) {
    const max = Math.max(...otros.map((j) => j.puntos));
    otro = al(otros.filter((j) => j.puntos === max), azar);
  } else if (cual === 'cambio' && otros.length) otro = al(otros, azar);
  t.pasos.push(otro ? { t: 'sorpresa', cual, otro: otro.id } : { t: 'sorpresa', cual });
  if (cual === 'robar' && otro) {
    const n = Math.min(POR_MONEDAS, otro.puntos);
    cobrar(p, otro.id, -n);
    cobrar(p, id, n);
  } else if (cual === 'lluvia') {
    for (const j of p.jugadores) cobrar(p, j.id, 3);
  } else if (cual === 'copa') {
    mudar(t, t.fichas[id]!.casilla, azar);
  } else if (cual === 'cambio' && otro) {
    const a = t.fichas[id]!, b = t.fichas[otro.id]!;
    [a.casilla, b.casilla] = [b.casilla, a.casilla];
    t.pasos.push({ t: 'cambio', a: id, b: otro.id });
  }
}

/* Lo que pasa donde ha caído. `salta`: aún puede avanzar o retroceder (no se encadenan dos). */
function caer(m: Movimiento, salta: boolean, cantar: number[]) {
  const t = m.p.tab!;
  const { casilla } = t.fichas[m.id]!;
  const { tipo } = PUEBLO[casilla]!;
  t.pasos.push({ t: 'cae', casilla });
  if (tipo === 'monedas') cobrar(m.p, m.id, POR_MONEDAS);
  else if (tipo === 'pierdes') cobrar(m.p, m.id, -POR_MONEDAS);
  else if (tipo === 'sorpresa') sorpresa(m);
  else if (tipo === 'batalla') {
    t.batalla = formarBatalla(m.p, m.id, m.azar, m.formatos);
    if (t.batalla) t.pasos.push({ t: 'batalla' });
  } else if (salta && (tipo === 'avanza' || tipo === 'retrocede')) {
    cantar.push(casilla);
    if (!andar(m, tipo === 'avanza' ? SALTO : -SALTO)) caer(m, false, cantar);
  }
}

/** Tira quien tiene el turno: deja el estado como acaba y en `pasos` lo que hay que animar. */
export function tirar(p: Partida, azar: Azar, formatos?: readonly Formato[]) {
  const t = p.tab!;
  const id = t.orden[t.turnoDe]!;
  const a = 1 + Math.floor(azar() * 6), b = 1 + Math.floor(azar() * 6);
  t.tirada++;
  t.pasos = [{ t: 'dados', a, b }];
  t.batalla = null;
  for (const k of Object.keys(t.fichas)) t.fichas[k]!.carton.bloqueado = false;
  const m: Movimiento = { p, id, azar, comprada: false, formatos };
  const cantar: number[] = [];
  if (!andar(m, a + b)) caer(m, true, cantar);
  cantar.push(t.fichas[id]!.casilla);
  /* La Salida no tiene número. */
  t.ultimo = cantar.map((c) => t.numeros[c]!).filter((n, i, l) => n > 0 && l.indexOf(n) === i);
  t.cantados = t.cantados.concat(t.ultimo.filter((n) => t.cantados.indexOf(n) < 0));
  for (const j of p.jugadores) if (j.ayudas) marcarSolo(t, j.id);
}

/* ---- Bingo ---- */

/** Con ayudas: se marca todo lo cantado. */
export function marcarSolo(t: Tablero, id: string) {
  const c = t.fichas[id]?.carton;
  if (c) c.marcados = c.numeros.filter((n) => t.cantados.indexOf(n) >= 0);
}

export function marcar(t: Tablero, id: string, numero: unknown): boolean {
  const c = t.fichas[id]?.carton;
  if (!c || typeof numero !== 'number' || c.numeros.indexOf(numero) < 0 || t.cantados.indexOf(numero) < 0 || c.marcados.indexOf(numero) >= 0) return false;
  c.marcados.push(numero);
  return true;
}

export const completo = (c: Carton) => c.numeros.every((n) => c.marcados.indexOf(n) >= 0);

export function bingo(p: Partida, id: string, azar: Azar): boolean {
  const t = p.tab!;
  const c = t.fichas[id]?.carton;
  /* Sin números cantados (alguien acaba de cantarlo) no cuenta ni se castiga. */
  if (!c || c.bloqueado || !t.cantados.length) return false;
  if (!completo(c)) {
    c.bloqueado = true;
    return true;
  }
  p.jugadores.find((j) => j.id === id)!.puntos += PREMIO_BINGO;
  for (const k of Object.keys(t.fichas)) t.fichas[k]!.carton = cartonNuevo(p.jugadores.length, azar);
  t.cantados = [];
  t.ultimo = [];
  t.bingo = { id, tirada: t.tirada };
  return true;
}

/* ---- Batalla ---- */

const FORMATOS: [number, number][] = [[1, 1], [1, 2], [1, 3], [2, 2]];

/** Quién contra quién, con los conectados; quien cae siempre entra. null: no hay con quién.
    `formatos`: si se puede, solo uno de estos. */
export function formarBatalla(p: Partida, id: string, azar: Azar, formatos?: readonly Formato[]): Batalla | null {
  const otros = p.jugadores.filter((j) => j.conectado && j.id !== id).map((j) => j.id);
  const posibles = FORMATOS.filter(([a, b]) => a + b <= otros.length + 1);
  if (!posibles.length) return null;
  const pedidos = posibles.filter(([a, b]) => formatos?.indexOf(`${a}v${b}` as Formato)! >= 0);
  const [a, b] = al(pedidos.length ? pedidos : posibles, azar);
  const dentro = barajar([id].concat(barajar(otros, azar).slice(0, a + b - 1)), azar);
  const equipos: Batalla['equipos'] = [dentro.slice(0, a), dentro.slice(a)];
  /* Con equipos iguales, el 0 es el de quien ha caído. */
  if (a === b && equipos[1].indexOf(id) >= 0) equipos.reverse();
  return { equipos, votos: {} };
}

export const enBatalla = (b: Batalla, id: string) => b.equipos[0].indexOf(id) >= 0 || b.equipos[1].indexOf(id) >= 0;

/** El papel de cada participante. */
export function papelesDe(b: Batalla): Record<string, Papel> {
  const tamanos: [number, number] = [b.equipos[0].length, b.equipos[1].length];
  const papeles: Record<string, Papel> = {};
  b.equipos.forEach((e, equipo) => e.forEach((id, indice) => { papeles[id] = { equipo: equipo as 0 | 1, indice, tamanos }; }));
  return papeles;
}

/** Reparte las monedas de la batalla y cambia en `resultados` los puntos por lo ganado o perdido. */
export function puntuarBatalla(p: Partida, resultados: Resultado[], alguno: boolean, notas: Record<string, number> = {}) {
  const b = p.tab!.batalla!;
  const puestos = (e: string[]) => e.map((id) => resultados.find((r) => r.id === id)?.puesto ?? resultados.length + 1);
  const [x, y] = b.equipos.map((e) => {
    const l = puestos(e);
    return { media: l.reduce((s, n) => s + n, 0) / l.length, mejor: Math.min(...l) };
  }) as [{ media: number; mejor: number }, { media: number; mejor: number }];
  let dif = x.media - y.media || x.mejor - y.mejor;
  /* En 1 contra 2, ganar solo por puesto es difícil: con el mismo puesto medio (queda segundo de
     tres) decide la nota, la suya contra la media de la pareja, y si es igual gana él. */
  const solo = b.equipos[0].length === 1 && b.equipos[1].length === 2 ? 0 : b.equipos[1].length === 1 && b.equipos[0].length === 2 ? 1 : null;
  if (solo !== null && x.media === y.media && x.mejor !== y.mejor) {
    /* Quien no termina no tiene nota: es la peor. */
    const nota = (id: string) => notas[id] ?? Infinity;
    const [uno, dos] = b.equipos[1 - solo]!;
    const gana1 = nota(b.equipos[solo]![0]!) <= (nota(uno!) + nota(dos!)) / 2;
    dif = gana1 === (solo === 0) ? -1 : 1;
  }
  pagarBatalla(p, resultados, !alguno || !dif ? null : dif < 0 ? 0 : 1);
}

/** Apunta quién ha ganado y reparte: a los equipos y a quien acertó el voto. */
export function pagarBatalla(p: Partida, resultados: Resultado[], gana: 0 | 1 | null) {
  const b = p.tab!.batalla!;
  b.gana = gana;
  const sumar = (id: string, n: number) => {
    const j = p.jugadores.find((z) => z.id === id);
    if (!j) return 0;
    const antes = j.puntos;
    j.puntos = Math.max(0, antes + n);
    return j.puntos - antes;
  };
  for (const r of resultados) r.puntos = gana === null ? 0 : sumar(r.id, b.equipos[gana].indexOf(r.id) >= 0 ? GANA_BATALLA : PIERDE_BATALLA);
  if (gana !== null) for (const id of Object.keys(b.votos)) if (b.votos[id] === gana) sumar(id, ACIERTA_VOTO);
}

/* ---- Juegos y orden ---- */

/** Uno de los que menos han salido, para no repetir hasta que han salido todos; nunca el último si hay otro. */
export function elegirJuego(posibles: readonly string[], salidos: readonly string[], azar: Azar): string {
  const veces = (id: string) => salidos.filter((x) => x === id).length;
  const min = Math.min(...posibles.map(veces));
  let bolsa = posibles.filter((id) => veces(id) === min);
  const ultimo = salidos[salidos.length - 1];
  if (bolsa.length === 1 && bolsa[0] === ultimo) bolsa = posibles.filter((id) => id !== ultimo);
  else bolsa = bolsa.filter((id) => id !== ultimo);
  return al(bolsa.length ? bolsa : posibles, azar);
}

/** El orden de la ronda siguiente: por puesto en el juego; quien no lo ha jugado, al final. */
export function ordenar(p: Partida): string[] {
  const puesto = (id: string) => p.resultados.find((r) => r.id === id)?.puesto ?? 99;
  const antes = p.tab!.orden;
  /* Con empate se mantiene como estaban. */
  return p.jugadores.map((j) => j.id).sort((a, b) => puesto(a) - puesto(b) || antes.indexOf(a) - antes.indexOf(b));
}

/** Quita del tablero a quien se va. */
export function quitarFicha(t: Tablero, id: string, fase: Partida['fase']) {
  const i = t.orden.indexOf(id);
  delete t.fichas[id];
  if (i >= 0) {
    t.orden.splice(i, 1);
    /* Tirando, quien venía detrás ocupa su sitio; moviendo o en batalla, al avanzar se sumará uno. */
    const pendiente = fase === 'mueve' || !!t.batalla;
    if (i < t.turnoDe || (i === t.turnoDe && pendiente)) t.turnoDe--;
    else if (i === t.turnoDe && fase === 'tirada') t.tirada++;
  }
  const b = t.batalla;
  if (b) {
    delete b.votos[id];
    b.equipos = [b.equipos[0].filter((x) => x !== id), b.equipos[1].filter((x) => x !== id)];
  }
}

/* ---- Clasificación ---- */

export interface Clasificado { id: string; puesto: number; copas: number; monedas: number }
interface ParaClasificar { jugadores: readonly { id: string; puntos: number }[]; tab?: Tablero | null }

/** El orden final: en el Tablero por copas y luego monedas; en Party, por puntos. Vale con `Partida` y con `Vista`. */
export function clasificar(p: ParaClasificar): Clasificado[] {
  const l = p.jugadores.map((j) => ({ id: j.id, puesto: 0, copas: p.tab?.fichas[j.id]?.copas ?? 0, monedas: j.puntos }));
  l.sort((a, b) => b.copas - a.copas || b.monedas - a.monedas);
  l.forEach((x, i) => {
    const a = l[i - 1];
    x.puesto = a && a.copas === x.copas && a.monedas === x.monedas ? a.puesto : i + 1;
  });
  return l;
}

