/*
 * Las reglas de la partida (docs/modo-party.md). Sin red, sin reloj y sin página: el azar, el
 * reto y las reglas del juego cargado llegan con cada acción. Lo del Tablero, en
 * tablero/reglas.ts: aquí solo sus fases.
 */
import type { Desenlace, Formato, JugadaDuelo } from '../juegos/tipos.ts';
import type { Personaje, Rasgos } from '../personaje/tipos.ts';
import { COPAS, LARGOS, type Jugador, type Partida, type Resultado, type Vista } from './tipos.ts';
import * as tablero from '../tablero/reglas.ts';

export { clasificar, type Clasificado } from '../tablero/reglas.ts';

export const MAX_JUGADORES = 12;
export const MAX_NOMBRE = 14;
export const MAX_IMAGEN = 80 * 1024;
/* Puntos por puesto; del sexto en adelante, 1. */
const PUNTOS = [10, 7, 5, 3, 2];
export const PUNTOS_AYUDA = 2;
/* Lo que vale una partida guardada. */
const CADUCA = 6 * 60 * 60 * 1000;

/** Si la partida guardada en `cuando` ya no se sigue. */
export const caducada = (cuando: unknown, ahora: number) => typeof cuando !== 'number' || ahora - cuando > CADUCA;

/** Lo que las reglas necesitan saber del juego cargado. */
export interface ReglasDeJuego {
  nota(jugada: any, reto: any): number;
  texto(jugada: any, reto: any): string;
  valida(jugada: unknown): boolean;
  nula?(jugada: any, reto: any): boolean;
  soloElPrimero?: boolean;
  sinTerminar?: string;
  conProtagonista?: boolean;
  textoProtagonista?(acierto: boolean, reto: any): string;
  resolver?(jugadas: JugadaDuelo<any>[], reto: any): Desenlace;
  revelado?(jugadas: JugadaDuelo<any>[], reto: any): number;
  conjunta?(jugadas: { id: string; jugada: any }[], reto: any): Record<string, { nota: number | null; texto: string }>;
  revelaTodosMs?: number;
}

interface Entorno {
  /** De 0 a 1. Hace falta al empezar y en el Tablero. */
  azar?: () => number;
  /** Ids de los juegos que hay. Hace falta al empezar y en el Tablero. */
  catalogo?: readonly string[];
  /** Con cuánta gente conectada sale cada juego, si pide un mínimo. */
  minimos?: Readonly<Record<string, number>>;
  /** Los juegos propios de las batallas. */
  duelos?: readonly { id: string; formatos: readonly Formato[] }[];
  /** Solo para los guiones: el duelo que sale siempre. */
  forzado?: string;
  /** El juego del turno. Hace falta para puntuar. */
  juego?: ReglasDeJuego;
}

export type Accion = Entorno & (
  | { t: 'movil'; de: string; m: unknown }
  | { t: 'conectar'; id: string }
  | { t: 'desconectar'; id: string }
  /** La pantalla ya tiene el juego y ha sacado el reto. */
  | { t: 'preparar'; reto: unknown }
  /** `id`: único para este turno (ver Turno). */
  | { t: 'finCuenta'; id: string }
  | { t: 'tiempo'; n: number }
  /** El protagonista se ha ido en pleno juego y no ha vuelto a tiempo. */
  | { t: 'sinProtagonista'; n: number }
  /** La pantalla se ha recargado. */
  | { t: 'recargada' }
  /** El máster sigue sin volver: pasa a otro conectado. */
  | { t: 'relevo' }
  /** Ya ha pasado el plazo para que vuelvan todos tras recargar. */
  | { t: 'yaNoEsperar' }
  /** Quien tiene el turno no ha tirado a tiempo: tira la pantalla, o se le salta si no está. */
  | { t: 'tirarSolo'; tirada: number }
  /** La pantalla ha acabado de animar. */
  | { t: 'finMueve'; tirada: number }
  /** La pantalla ha acabado el revelado. */
  | { t: 'revelado'; n: number }
);

export const nueva = (): Partida => ({ fase: 'sala', master: null, jugadores: [], modo: 'party', copas: COPAS[0], tab: null, largo: LARGOS[0], quitados: [], juegos: [], n: 0, turno: null, resultados: [] });

/** Cuántas veces ha salido ya en esta partida el juego que toca. */
export const vezDe = (p: Partida) => p.juegos.slice(0, p.n).filter((id) => id === p.juegos[p.n]).length;

export function limpiarNombre(v: unknown): string {
  if (typeof v !== 'string') return '';
  // eslint-disable-next-line no-control-regex
  const s = v.slice(0, 200).replace(/[\u0000-\u001f\u007f\s]+/g, ' ').trim();
  return Array.from(s).slice(0, MAX_NOMBRE).join('').trim();
}

const imagenValida = (v: unknown): v is string =>
  typeof v === 'string' && v.length < MAX_IMAGEN && /^data:image\/(webp|png);base64,[A-Za-z0-9+/]+={0,2}$/.test(v);

/** Copia solo lo conocido, o null si no vale. */
export function limpiarPersonaje(v: unknown): Personaje | null {
  const p = v as any;
  if (!p || typeof p !== 'object') return null;
  if (p.tipo === 'hecho') return typeof p.nombre === 'string' && /^[A-Za-z]{1,20}$/.test(p.nombre) ? { tipo: 'hecho', nombre: p.nombre } : null;
  if (p.tipo !== 'propio' || !imagenValida(p.quieto) || !imagenValida(p.salto) || !p.rasgos || typeof p.rasgos !== 'object') return null;
  const rasgos: any = {};
  for (const k of ['piel', 'colorPelo', 'colorRopa']) {
    const n = p.rasgos[k];
    if (!Number.isInteger(n) || n < 0 || n > 99) return null;
    rasgos[k] = n;
  }
  for (const k of ['ojos', 'nariz', 'boca', 'barba', 'pelo', 'gorro', 'ropa', 'extra']) {
    const s = p.rasgos[k];
    if (typeof s !== 'string' || s.length > 24) return null;
    rasgos[k] = s;
  }
  return { tipo: 'propio', rasgos: rasgos as Rasgos, quieto: p.quieto, salto: p.salto };
}

/** Elige `cuantos` juegos sin repetir ninguno hasta que han salido todos. */
export function elegirJuegos(catalogo: readonly string[], cuantos: number, azar: () => number): string[] {
  const salida: string[] = [];
  while (catalogo.length && salida.length < cuantos) {
    const bolsa = catalogo.slice();
    for (let i = bolsa.length - 1; i > 0; i--) {
      const j = Math.floor(azar() * (i + 1));
      [bolsa[i], bolsa[j]] = [bolsa[j]!, bolsa[i]!];
    }
    /* Que no salga dos veces seguidas al empezar otra vuelta. */
    if (bolsa.length > 1 && bolsa[0] === salida[salida.length - 1]) bolsa.push(bolsa.shift()!);
    salida.push(...bolsa);
  }
  return salida.slice(0, cuantos);
}

const buscar = (p: Partida, id: string) => p.jugadores.find((j) => j.id === id);
/** Quienes juegan este turno y están conectados. */
const presentes = (p: Partida) => p.jugadores.filter((j) => !j.espera && j.conectado);

function limpiarTurno(p: Partida) {
  p.resultados = [];
  for (const j of p.jugadores) {
    j.listo = j.sinAyudaAhora = j.espera = false;
    delete j.jugada;
  }
}

function nuevaPrueba(p: Partida) {
  p.fase = 'prueba';
  p.turno = null;
  limpiarTurno(p);
}

/** Lo que ha hecho cada participante en un duelo. A quien se ha ido, sin jugada. */
export function jugadasDuelo(p: Partida): JugadaDuelo<any>[] {
  const papeles = p.turno?.papeles ?? {};
  return Object.keys(papeles).map((id) => {
    const j = buscar(p, id);
    return { id, papel: papeles[id]!, jugada: j?.jugada ?? p.turno!.ultimo?.[id] ?? null, ...(j ? {} : { fuera: true }) };
  });
}

/* Ha mandado algo que puntúa. */
const vale = (j: Jugador, juego: ReglasDeJuego, reto: unknown) =>
  j.jugada !== undefined && j.jugada !== null && !juego.nula?.(j.jugada, reto);

/* Los duelos no usan nota: gana el equipo que dice `resolver`, y sin ninguna jugada, nadie. */
function resolverDuelo(p: Partida, juego: ReglasDeJuego) {
  const turno = p.turno!;
  const b = p.tab!.batalla!;
  const jugadas = jugadasDuelo(p);
  const alguno = jugadas.some((j) => j.jugada !== null);
  const desenlace = alguno ? juego.resolver!(jugadas, turno.reto) : undefined;
  const gana = desenlace ? desenlace.gana : null;
  const resultados: Resultado[] = p.jugadores.filter((j) => !j.espera).map((j) => ({
    id: j.id, puntos: 0, puesto: gana === null || b.equipos[gana].indexOf(j.id) >= 0 ? 1 : 2,
    texto: desenlace ? desenlace.textos[j.id] ?? '' : 'No ha terminado',
  })).sort((x, y) => x.puesto - y.puesto);
  tablero.pagarBatalla(p, resultados, gana);
  if (desenlace) {
    const ms = juego.revelado?.(jugadas, turno.reto) ?? 0;
    p.turno = ms > 0 ? { ...turno, desenlace, revela: ms } : { ...turno, desenlace };
  }
  p.resultados = resultados;
  p.fase = 'resultado';
}

function puntuar(p: Partida, juego: ReglasDeJuego) {
  if (juego.resolver && p.tab?.batalla && p.turno!.papeles) return resolverDuelo(p, juego);
  const { reto } = p.turno!;
  const { protagonista } = p.turno!;
  const juegan = p.jugadores.filter((j) => !j.espera && j.id !== protagonista);
  const ayuda = (j: Jugador) => (j.ayudas && !j.sinAyudaAhora ? PUNTOS_AYUDA : 0);
  const validos = juegan.filter((j) => vale(j, juego, reto));
  /* Con `conjunta`, lo de cada uno depende de lo de todos: una sola llamada. */
  const jugadas = validos.map((j) => ({ id: j.id, jugada: j.jugada }));
  const juntas = juego.conjunta && validos.length ? juego.conjunta(jugadas, reto) : undefined;
  const hechos = validos
    .map((j) => juntas
      ? { j, nota: juntas[j.id]!.nota, texto: juntas[j.id]!.texto }
      : { j, nota: juego.nota(j.jugada, reto), texto: juego.texto(j.jugada, reto) })
    .filter((h): h is { j: Jugador; nota: number; texto: string } => h.nota !== null)
    .sort((a, b) => a.nota - b.nota);
  const resultados: Resultado[] = hechos.map(({ j, nota, texto }) => {
    const puesto = hechos.findIndex((h) => h.nota === nota) + 1;
    const puntos = (PUNTOS[puesto - 1] || 1) + ayuda(j);
    return { id: j.id, puesto, puntos, texto };
  });
  for (const j of juegan) {
    /* null: lo ha mandado su móvil. undefined: se ha ido, no ha llegado nada u otro ha sido antes. */
    if (!hechos.some((h) => h.j === j)) {
      const texto = juntas?.[j.id] ? juntas[j.id]!.texto
        : j.jugada !== undefined && j.jugada !== null ? juego.texto(j.jugada, reto)
        : ((j.jugada === null || juego.soloElPrimero) && juego.sinTerminar) || 'No ha terminado';
      resultados.push({ id: j.id, puesto: hechos.length + 1, puntos: 0, texto });
    }
  }
  /* El protagonista se lleva lo de la mejor jugada: primero, empatado con quien la ha hecho. */
  const suyo = protagonista ? buscar(p, protagonista) : undefined;
  if (suyo && !suyo.espera) {
    const acierto = hechos.length > 0;
    const r = { id: suyo.id, puesto: 1, puntos: acierto ? PUNTOS[0]! + ayuda(suyo) : 0, texto: juego.textoProtagonista?.(acierto, reto) ?? '' };
    resultados.splice(acierto ? hechos.filter((h) => h.nota === hechos[0]!.nota).length : resultados.length, 0, r);
  }
  if (p.tab?.batalla) {
    const notas: Record<string, number> = {};
    for (const h of hechos) notas[h.j.id] = h.nota;
    tablero.puntuarBatalla(p, resultados, hechos.length > 0, notas);
  }
  else for (const r of resultados) buscar(p, r.id)!.puntos += r.puntos;
  if (juntas && juego.revelaTodosMs) p.turno = { ...p.turno!, conjuntas: jugadas, revela: juego.revelaTodosMs };
  p.resultados = resultados;
  p.fase = 'resultado';
}

/** Pasa de fase si ya no hay que esperar a nadie. */
function avanzar(p: Partida, juego?: ReglasDeJuego) {
  const quienes = presentes(p);
  if (!p.turno) return false;
  if (!quienes.length) {
    /* En pleno juego solo quedan quienes esperan al siguiente: no hay a quién esperar. */
    if (p.fase !== 'juego' || !juego || !p.jugadores.some((j) => j.conectado)) return false;
    puntuar(p, juego);
  } else if (p.fase === 'prueba' && !p.esperando && quienes.every((j) => j.listo)) p.fase = 'cuenta';
  /* El protagonista no manda jugada. Si no queda nadie más, o solo cuenta el primero y ya está, se acaba. */
  else if (p.fase === 'juego' && juego && (quienes.every((j) => j.id === p.turno!.protagonista || j.jugada !== undefined)
    || (juego.soloElPrimero && p.jugadores.some((j) => !j.espera && vale(j, juego, p.turno!.reto))))) puntuar(p, juego);
  else return false;
  return true;
}

/* ---- Las fases del Tablero ---- */

const conectados = (p: Partida) => p.jugadores.filter((j) => j.conectado).length;

const encendidosDe = (p: Partida, catalogo: readonly string[]) => {
  const l = catalogo.filter((id) => !p.quitados.includes(id));
  /* Vacío solo si los que quedaban ya no existen en esta versión. */
  return l.length ? l : catalogo;
};

/* Añade el juego que toca: `n` sigue siendo su posición, como en Party. */
function otroJuego(p: Partida, posibles: readonly string[], azar: () => number) {
  p.juegos = [...p.juegos, tablero.elegirJuego(posibles, p.juegos, azar)];
  p.n = p.juegos.length - 1;
}

function finRonda(p: Partida, a: Accion) {
  if (!a.azar || !a.catalogo) return;
  const posibles = encendidosDe(p, a.catalogo);
  const bastan = posibles.filter((id) => (a.minimos?.[id] ?? 0) <= conectados(p));
  p.tab!.batalla = null;
  otroJuego(p, bastan.length ? bastan : posibles, a.azar);
  nuevaPrueba(p);
}

/* Pasa el turno; si era el último, al juego de todos. */
function siguienteTurno(p: Partida, a: Accion) {
  const t = p.tab!;
  t.batalla = null;
  t.turnoDe++;
  p.fase = 'tirada';
  p.turno = null;
  limpiarTurno(p);
  if (t.turnoDe >= t.orden.length) finRonda(p, a);
}

function empezarBatalla(p: Partida, a: Accion) {
  const b = p.tab!.batalla!;
  /* Sin protagonista ni mínimo (el único con protagonista pide mínimo). */
  const sirven = (l: readonly string[]) => l.filter((id) => !a.minimos?.[id]);
  let posibles: readonly string[] = sirven(encendidosDe(p, a.catalogo!));
  if (!posibles.length) posibles = sirven(a.catalogo!);
  if (!posibles.length) posibles = a.catalogo!;
  /* La mitad de las veces, uno de los duelos que valen para este formato. */
  const formato = `${b.equipos[0].length}v${b.equipos[1].length}` as Formato;
  const duelos = (a.duelos ?? []).filter((d) => d.formatos.indexOf(formato) >= 0).map((d) => d.id);
  if (a.forzado && duelos.indexOf(a.forzado) >= 0) posibles = [a.forzado];
  else if (duelos.length && a.azar!() < 0.5) posibles = duelos;
  nuevaPrueba(p);
  for (const j of p.jugadores) j.espera = !tablero.enBatalla(b, j.id);
  otroJuego(p, posibles, a.azar!);
}

function finMueve(p: Partida, a: Accion) {
  const t = p.tab!;
  /* Con bingo se queda en `mueve`, sin pasos, mientras la pantalla lo anuncia. */
  if (!tablero.ganador(t) && a.azar && tablero.cobrarBingo(p, a.azar)) t.pasos = [];
  else if (tablero.ganador(t)) {
    p.fase = 'final';
    t.batalla = null;
  } else if (t.batalla && t.batalla.equipos[0].length && t.batalla.equipos[1].length && a.azar && a.catalogo?.length) empezarBatalla(p, a);
  else siguienteTurno(p, a);
}

/* Lo que el Tablero no puede dejar colgado tras cualquier acción. */
function revisar(p: Partida, a: Accion): boolean {
  const t = p.tab;
  if (!t || !p.jugadores.length) return false;
  const b = t.batalla;
  if (b && b.gana === undefined && (p.fase === 'prueba' || p.fase === 'cuenta' || p.fase === 'juego')) {
    /* Un equipo vacío, o ningún participante conectado mientras los demás miran: no hay batalla. */
    const nadie = p.fase === 'prueba' && !p.esperando && !presentes(p).length && conectados(p) > 0;
    if (!b.equipos[0].length || !b.equipos[1].length || nadie) {
      siguienteTurno(p, a);
      return true;
    }
  }
  if (p.fase === 'tirada' && t.turnoDe >= t.orden.length) {
    finRonda(p, a);
    return true;
  }
  return false;
}

function tirar(p: Partida, a: Accion) {
  if (!a.azar) return false;
  const forzado = a.duelos?.find((d) => d.id === a.forzado);
  tablero.tirar(p, a.azar, forzado?.formatos);
  p.fase = 'mueve';
  return true;
}

/* La misma gente, sin puntos y sin partida. */
function aLaSala(p: Partida) {
  p.fase = 'sala';
  p.juegos = [];
  p.n = 0;
  p.turno = null;
  p.tab = null;
  delete p.protagonismos;
  limpiarTurno(p);
  for (const j of p.jugadores) j.puntos = 0;
}

function quitar(p: Partida, id: string) {
  p.jugadores = p.jugadores.filter((j) => j.id !== id);
  p.resultados = p.resultados.filter((r) => r.id !== id);
  if (p.tab) tablero.quitarFicha(p.tab, id, p.fase);
}

/* Cambia `p` (que ya es una copia) y dice si ha cambiado algo. */
function deMovil(p: Partida, de: string, m: any, a: Accion): boolean {
  if (!m || typeof m !== 'object' || !de || de.length > 40) return false;
  let yo = buscar(p, de);
  if (m.t === 'entrar') {
    const nombre = limpiarNombre(m.nombre);
    const personaje = limpiarPersonaje(m.personaje);
    if (yo) {
      const cambios = p.fase === 'sala' && !!nombre && !!personaje;
      if (yo.conectado && !cambios) return false;
      yo.conectado = true;
      if (cambios) Object.assign(yo, { nombre, personaje });
    } else {
      if (!nombre || !personaje || p.jugadores.length >= MAX_JUGADORES || (p.tab && !a.azar)) return false;
      yo = {
        id: de, nombre, personaje, conectado: true, puntos: 0, ayudas: false, sinAyudaAhora: false, listo: false,
        espera: p.fase === 'cuenta' || p.fase === 'juego' || p.fase === 'resultado' || p.fase === 'final' || (p.fase === 'prueba' && !!p.tab?.batalla),
      };
      p.jugadores.push(yo);
      /* Sale de la Salida con 10 monedas y tira el último. */
      if (p.tab) {
        yo.puntos = tablero.INICIALES;
        p.tab.fichas[de] = tablero.fichaNueva(p.jugadores.length, a.azar!);
        p.tab.orden.push(de);
      }
    }
    if (!p.master) p.master = de;
    return true;
  }
  if (!yo) return false;
  const manda = p.master === de;
  switch (m.t) {
    case 'listo':
      if (p.fase !== 'prueba' || !p.turno || yo.espera || typeof m.si !== 'boolean' || yo.listo === m.si) return false;
      yo.listo = m.si;
      return true;
    case 'ayuda':
      if (p.fase !== 'prueba' || !yo.ayudas || typeof m.si !== 'boolean') return false;
      yo.sinAyudaAhora = !m.si;
      return true;
    case 'jugada':
      if (p.fase !== 'juego' || m.n !== p.n || yo.espera || yo.jugada !== undefined || de === p.turno?.protagonista) return false;
      if (m.id !== undefined && m.id !== p.turno?.id) return false;
      if (m.jugada !== null && !(a.juego && a.juego.valida(m.jugada))) return false;
      yo.jugada = m.jugada;
      return true;
    case 'tirar': {
      const t = p.tab;
      return p.fase === 'tirada' && !!t && m.tirada === t.tirada && de === t.orden[t.turnoDe] && tirar(p, a);
    }
    case 'voto': {
      const t = p.tab;
      const b = t?.batalla;
      if (!t || !b || p.fase !== 'prueba' || m.tirada !== t.tirada || (m.equipo !== 0 && m.equipo !== 1)) return false;
      /* Mientras dura la prueba se puede cambiar. */
      if (tablero.enBatalla(b, de) || b.votos[de] === m.equipo) return false;
      b.votos[de] = m.equipo;
      return true;
    }
    case 'modo':
      if (!manda || p.fase !== 'sala' || (m.modo !== 'party' && m.modo !== 'tablero') || m.modo === p.modo) return false;
      p.modo = m.modo;
      return true;
    case 'copas':
      if (!manda || p.fase !== 'sala' || COPAS.indexOf(m.copas) < 0 || m.copas === p.copas) return false;
      p.copas = m.copas;
      return true;
    case 'largo':
      if (!manda || p.fase !== 'sala' || LARGOS.indexOf(m.largo) < 0) return false;
      p.largo = m.largo;
      return true;
    case 'juego': {
      if (!manda || p.fase !== 'sala' || typeof m.si !== 'boolean' || !a.catalogo?.includes(m.id)) return false;
      if (m.si === !p.quitados.includes(m.id)) return false;
      /* Al menos uno queda encendido. */
      if (!m.si && a.catalogo.every((id) => id === m.id || p.quitados.includes(id))) return false;
      p.quitados = m.si ? p.quitados.filter((id) => id !== m.id) : [...p.quitados, m.id];
      return true;
    }
    case 'ayudas': {
      const otro = buscar(p, m.id);
      if (!manda || !otro || typeof m.si !== 'boolean' || p.fase === 'cuenta' || p.fase === 'juego') return false;
      otro.ayudas = m.si;
      return true;
    }
    case 'echar':
      if (!manda || m.id === de || !buscar(p, m.id)) return false;
      quitar(p, m.id);
      return true;
    case 'salir':
      /* El mando, si lo tenía, pasa enseguida (reducir) y la fase avanza si ya no falta nadie. */
      quitar(p, de);
      if (!p.jugadores.length) aLaSala(p);
      return true;
    case 'terminar':
      if (!manda || p.fase === 'sala' || m.fase !== p.fase || m.n !== p.n) return false;
      aLaSala(p);
      return true;
    case 'empezar':
      if (!manda || m.fase !== p.fase || m.n !== p.n) return false;
      if (p.fase === 'sala') {
        if (!a.azar || !a.catalogo || !a.catalogo.length || !conectados(p)) return false;
        if (p.modo === 'tablero') {
          limpiarTurno(p);
          p.juegos = [];
          p.n = 0;
          tablero.empezar(p, a.azar);
          p.fase = 'tirada';
          return true;
        }
        const posibles = encendidosDe(p, a.catalogo);
        /* Los que piden más gente no salen, salvo que no quede otro. */
        const bastan = posibles.filter((id) => (a.minimos?.[id] ?? 0) <= conectados(p));
        p.juegos = elegirJuegos(bastan.length ? bastan : posibles, p.largo, a.azar);
        p.n = 0;
        nuevaPrueba(p);
        return true;
      }
      if (p.fase !== 'prueba' || !p.turno || !presentes(p).length) return false;
      p.fase = 'cuenta';
      return true;
    case 'seguir':
      if (!manda || m.fase !== p.fase || m.n !== p.n || p.turno?.revela) return false;
      if (p.fase === 'resultado' && p.tab) {
        if (p.tab.batalla) siguienteTurno(p, a);
        else {
          p.tab.orden = tablero.ordenar(p);
          p.tab.ronda++;
          p.tab.turnoDe = 0;
          p.fase = 'tirada';
          p.turno = null;
          limpiarTurno(p);
        }
        return true;
      }
      if (p.fase === 'resultado') {
        if (p.n + 1 < p.juegos.length) {
          p.n++;
          nuevaPrueba(p);
        } else {
          p.fase = 'final';
          p.turno = null;
        }
        return true;
      }
      if (p.fase !== 'final') return false;
      aLaSala(p);
      return true;
    default:
      return false;
  }
}

const relevar = (p: Partida) => {
  const otro = p.jugadores.find((j) => j.conectado);
  if (!otro) return false;
  p.master = otro.id;
  return true;
};

function aplicar(p: Partida, a: Accion): boolean {
  switch (a.t) {
    case 'movil':
      return deMovil(p, a.de, a.m, a);
    case 'conectar': {
      const j = buscar(p, a.id);
      if (!j || j.conectado) return false;
      j.conectado = true;
      return true;
    }
    case 'desconectar': {
      const j = buscar(p, a.id);
      if (!j || !j.conectado) return false;
      /* El máster conserva el mando: la pantalla le espera un rato antes del relevo. */
      j.conectado = j.listo = false;
      return true;
    }
    case 'preparar':
      if (p.fase !== 'prueba' || p.turno || !p.juegos[p.n]) return false;
      p.turno = { juego: p.juegos[p.n]!, reto: a.reto, vez: vezDe(p) };
      return true;
    case 'finCuenta':
      if (p.fase !== 'cuenta') return false;
      p.fase = 'juego';
      p.turno = { ...p.turno!, id: a.id };
      if (p.tab?.batalla) p.turno.papeles = tablero.papelesDe(p.tab.batalla);
      if (p.turno.protagonista) {
        const yo = p.turno.protagonista;
        p.protagonismos = { ...p.protagonismos, [yo]: (p.protagonismos?.[yo] ?? 0) + 1 };
      }
      return true;
    case 'tiempo':
      if (p.fase !== 'juego' || a.n !== p.n || !a.juego) return false;
      puntuar(p, a.juego);
      return true;
    case 'sinProtagonista': {
      const suyo = p.turno?.protagonista;
      if (p.fase !== 'juego' || a.n !== p.n || !a.juego || !suyo || buscar(p, suyo)?.conectado || !p.jugadores.some((j) => j.conectado)) return false;
      puntuar(p, a.juego);
      return true;
    }
    case 'recargada': {
      const estaban = p.jugadores.filter((j) => j.conectado || p.esperando?.includes(j.id)).map((j) => j.id);
      if (estaban.length) p.esperando = estaban;
      if (p.fase === 'cuenta' || p.fase === 'juego') {
        /* Si ya se estaba jugando, el reto se ha visto: se sortea otro. */
        if (p.fase === 'juego') p.turno = null;
        p.fase = 'prueba';
        for (const j of p.jugadores) delete j.jugada;
      }
      for (const j of p.jugadores) j.conectado = j.listo = false;
      /* El revelado tampoco se repite. */
      if (p.turno?.revela) {
        const { revela: _, ...turno } = p.turno;
        p.turno = turno;
      }
      /* Partidas guardadas con el bingo de antes, que se cantaba a mano. */
      if (p.tab?.bingo && !p.tab.bingo.ids) p.tab.bingo = null;
      /* No se repite la animación: sin pasos, la pantalla sigue enseguida. */
      if (p.fase === 'mueve' && p.tab) p.tab.pasos = [];
      return true;
    }
    case 'revelado': {
      if (p.fase !== 'resultado' || a.n !== p.n || !p.turno?.revela) return false;
      const { revela: _, ...turno } = p.turno;
      p.turno = turno;
      return true;
    }
    case 'yaNoEsperar':
      if (!p.esperando) return false;
      delete p.esperando;
      return true;
    case 'relevo': {
      const m = p.master ? buscar(p, p.master) : undefined;
      return (!m || !m.conectado) && relevar(p);
    }
    case 'tirarSolo': {
      const t = p.tab;
      if (p.fase !== 'tirada' || !t || a.tirada !== t.tirada || !conectados(p)) return false;
      if (buscar(p, t.orden[t.turnoDe]!)?.conectado) return tirar(p, a);
      /* No está: se le salta. `revisar` cierra la ronda si era el último. */
      t.tirada++;
      t.turnoDe++;
      t.pasos = [];
      return true;
    }
    case 'finMueve':
      if (p.fase !== 'mueve' || !p.tab || a.tirada !== p.tab.tirada) return false;
      finMueve(p, a);
      return true;
  }
}

/* Si el juego lo pide y falta (o se ha ido antes de jugar), elige protagonista: de quienes menos
   veces lo han sido, uno al azar. Tras recargar la pantalla se le espera. */
function repartir(p: Partida, a: Accion): boolean {
  if (!p.turno || !a.juego?.conProtagonista || !a.azar || (p.fase !== 'prueba' && p.fase !== 'cuenta')) return false;
  const actual = p.turno.protagonista;
  if (actual && (buscar(p, actual)?.conectado || p.esperando?.includes(actual))) return false;
  const quienes = presentes(p);
  if (!quienes.length) return false;
  const veces = (j: Jugador) => p.protagonismos?.[j.id] ?? 0;
  const menos = Math.min(...quienes.map(veces));
  const candidatos = quienes.filter((j) => veces(j) === menos);
  p.turno = { ...p.turno, protagonista: candidatos[Math.floor(a.azar() * candidatos.length)]!.id };
  return true;
}

/** Si lo que llega en vivo (marca o trazos) es de alguien que está jugando este turno. */
export function delTurno(p: Partida, de: string, id: unknown): boolean {
  const j = buscar(p, de);
  return p.fase === 'juego' && !!j && !j.espera && id === p.turno?.id;
}

/** La partida después de la acción. Si la acción no vale, devuelve la misma. */
export function reducir(partida: Partida, accion: Accion): Partida {
  /* Las partidas guardadas antes no traen `quitados` ni lo del Tablero: se abren como Party. */
  const p: Partida = {
    ...partida, quitados: partida.quitados ?? [], jugadores: partida.jugadores.map((j) => ({ ...j })),
    modo: partida.modo ?? 'party', copas: partida.copas ?? COPAS[0],
    /* Copia entera: las reglas del Tablero la cambian por dentro. */
    tab: partida.tab ? JSON.parse(JSON.stringify(partida.tab)) : null,
  };
  const cambia = aplicar(p, accion);
  /* Al recargar no hay nadie conectado: el mando se guarda para quien lo tenía. */
  if (cambia && p.master && !buscar(p, p.master)) {
    p.master = null;
    if (!relevar(p) && p.jugadores[0]) p.master = p.jugadores[0].id;
  }
  if (cambia && p.esperando) {
    /* Quien ha vuelto (o ya no está) deja de esperarse. */
    p.esperando = p.esperando.filter((id) => buscar(p, id)?.conectado === false);
    if (!p.esperando.length) delete p.esperando;
  }
  const elegido = repartir(p, accion);
  /* Antes de avanzar: una batalla que ya no se puede jugar no pasa a la cuenta. */
  const arreglado = revisar(p, accion);
  const avanza = avanzar(p, accion.juego);
  return cambia || elegido || arreglado || avanza ? p : partida;
}

export function vistaPara(p: Partida, id: string): Vista {
  const { juegos, jugadores, esperando: _, protagonismos: __, ...resto } = p;
  return {
    ...resto,
    total: juegos.length || p.largo,
    yo: id,
    jugadores: jugadores.map(({ personaje, jugada, ...j }) => ({ ...j, jugado: jugada !== undefined })),
  };
}
