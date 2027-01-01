/*
 * Las reglas de la partida (docs/modo-party.md). Sin red, sin reloj y sin página: el azar, el
 * reto y las reglas del juego cargado llegan con cada acción.
 */
import type { Personaje, Rasgos } from '../personaje/tipos.ts';
import { LARGOS, type Jugador, type Partida, type Resultado, type Vista } from './tipos.ts';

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
  sinTerminar?: string;
  conProtagonista?: boolean;
  textoProtagonista?(acierto: boolean): string;
}

interface Entorno {
  /** De 0 a 1. Hace falta al empezar. */
  azar?: () => number;
  /** Ids de los juegos que hay. Hace falta al empezar. */
  catalogo?: readonly string[];
  /** Con cuánta gente conectada sale cada juego, si pide un mínimo. */
  minimos?: Readonly<Record<string, number>>;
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
);

export const nueva = (): Partida => ({ fase: 'sala', master: null, jugadores: [], largo: LARGOS[0], quitados: [], juegos: [], n: 0, turno: null, resultados: [] });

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

function puntuar(p: Partida, juego: ReglasDeJuego) {
  const { reto } = p.turno!;
  const { protagonista } = p.turno!;
  const juegan = p.jugadores.filter((j) => !j.espera && j.id !== protagonista);
  const ayuda = (j: Jugador) => (j.ayudas && !j.sinAyudaAhora ? PUNTOS_AYUDA : 0);
  const hechos = juegan
    .filter((j) => j.jugada !== undefined && j.jugada !== null)
    .map((j) => ({ j, nota: juego.nota(j.jugada, reto) }))
    .sort((a, b) => a.nota - b.nota);
  const resultados: Resultado[] = hechos.map(({ j, nota }) => {
    const puesto = hechos.findIndex((h) => h.nota === nota) + 1;
    const puntos = (PUNTOS[puesto - 1] || 1) + ayuda(j);
    return { id: j.id, puesto, puntos, texto: juego.texto(j.jugada, reto) };
  });
  for (const j of juegan) {
    /* null: lo ha mandado su móvil. undefined: se ha ido o no ha llegado nada. */
    if (j.jugada === undefined || j.jugada === null) {
      const texto = (j.jugada === null && juego.sinTerminar) || 'No ha terminado';
      resultados.push({ id: j.id, puesto: hechos.length + 1, puntos: 0, texto });
    }
  }
  /* El protagonista se lleva lo de la mejor jugada: primero, empatado con quien la ha hecho. */
  const suyo = protagonista ? buscar(p, protagonista) : undefined;
  if (suyo && !suyo.espera) {
    const acierto = hechos.length > 0;
    const r = { id: suyo.id, puesto: 1, puntos: acierto ? PUNTOS[0]! + ayuda(suyo) : 0, texto: juego.textoProtagonista?.(acierto) ?? '' };
    resultados.splice(acierto ? hechos.filter((h) => h.nota === hechos[0]!.nota).length : resultados.length, 0, r);
  }
  for (const r of resultados) buscar(p, r.id)!.puntos += r.puntos;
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
  /* El protagonista no manda jugada. Si no queda nadie más, se acaba ya. */
  else if (p.fase === 'juego' && juego && quienes.every((j) => j.id === p.turno!.protagonista || j.jugada !== undefined)) puntuar(p, juego);
  else return false;
  return true;
}

/* La misma gente, sin puntos y sin partida. */
function aLaSala(p: Partida) {
  p.fase = 'sala';
  p.juegos = [];
  p.n = 0;
  p.turno = null;
  delete p.protagonismos;
  limpiarTurno(p);
  for (const j of p.jugadores) j.puntos = 0;
}

function quitar(p: Partida, id: string) {
  p.jugadores = p.jugadores.filter((j) => j.id !== id);
  p.resultados = p.resultados.filter((r) => r.id !== id);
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
      if (!nombre || !personaje || p.jugadores.length >= MAX_JUGADORES) return false;
      yo = {
        id: de, nombre, personaje, conectado: true, puntos: 0, ayudas: false, sinAyudaAhora: false, listo: false,
        espera: p.fase === 'cuenta' || p.fase === 'juego' || p.fase === 'resultado' || p.fase === 'final',
      };
      p.jugadores.push(yo);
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
        const conectados = p.jugadores.filter((j) => j.conectado).length;
        if (!a.azar || !a.catalogo || !a.catalogo.length || !conectados) return false;
        const encendidos = a.catalogo.filter((id) => !p.quitados.includes(id));
        /* Vacío solo si los que quedaban ya no existen en esta versión. */
        const posibles = encendidos.length ? encendidos : a.catalogo;
        /* Los que piden más gente no salen, salvo que no quede otro. */
        const bastan = posibles.filter((id) => (a.minimos?.[id] ?? 0) <= conectados);
        p.juegos = elegirJuegos(bastan.length ? bastan : posibles, p.largo, a.azar);
        p.n = 0;
        nuevaPrueba(p);
        return true;
      }
      if (p.fase !== 'prueba' || !p.turno || !presentes(p).length) return false;
      p.fase = 'cuenta';
      return true;
    case 'seguir':
      if (!manda || m.fase !== p.fase || m.n !== p.n) return false;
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
  /* Las partidas guardadas antes no traen `quitados`. */
  const p: Partida = { ...partida, quitados: partida.quitados ?? [], jugadores: partida.jugadores.map((j) => ({ ...j })) };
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
  const avanza = avanzar(p, accion.juego);
  return cambia || elegido || avanza ? p : partida;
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
