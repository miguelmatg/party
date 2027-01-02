/* La pantalla grande: crea la sala, guarda la partida y decide. */
import { useEffect, useRef, useState } from 'preact/hooks';
import qrcode from 'qrcode-generator';
import Sala, { PREFIJO, type Anfitrion, type Estado } from '../red/sala.js';
import { caducada, nueva, delTurno, reducir, vezDe, vistaPara, MAX_NOMBRE, type Accion } from '../partida/reglas.ts';
import type { Partida } from '../partida/tipos.ts';
import type { Personaje } from '../personaje/tipos.ts';
import { DUELOS, JUEGOS } from '../juegos/catalogo.ts';
import { CUENTA, PASO_CUENTA, guardar, leer, useDescargas, useDespierto, useJuego } from '../comun.ts';
import { Escena, precargarMapa } from '../tablero/Escena.tsx';
import { DUELO, azar } from '../tablero/ensayo.ts';
import { AnuncioBingo, Cuenta, Final, Juego, PruebaDeJuego, Resultados, Revelacion, Sala as Espera } from './escenas.tsx';
import { alDespertar, despertar, dormido, flojo, musica, sonar, volumen } from '../sonido/sonido.ts';
import { callar, decir } from '../sonido/voz.ts';
import { habla, musicaDe } from '../sonido/guion.ts';
import { alternar, apagado, efectivo, elegir, limpiar, pedido, type Guardado as Volumen } from '../sonido/ajustes.ts';
import './pantalla.css';

const GUARDADA = 'party-pantalla';
const SONIDO = 'party-sonido';
/* Lo que espera a que vuelva el máster antes de pasar el mando. */
const RELEVO = 6000;
/* Lo que espera, tras recargarse, a que vuelvan todos antes de arrancar por «todos listos». */
const VUELTA = 5000;
/* Los personajes propios pesan: van aparte y solo se escriben cuando cambian. */
const PERSONAJES = 'party-personajes';
const IDS = JUEGOS.map((j) => j.id);
/* Sin `Object.fromEntries`: las teles de 2019 no lo tienen. */
const MINIMOS: Record<string, number> = {};
for (const j of JUEGOS) MINIMOS[j.id] = j.minimo ?? 0;
/* Lo que se espera a que vuelva el protagonista antes de puntuar sin él. */
const SIN_PROTAGONISTA = 6000;
/* Lo que se guarda en vivo de un turno, como mucho. */
const MAX_VIVO = 4000;
/* Tablero: lo que se espera antes de tirar por quien tiene el turno, o de saltarle si no está. */
const TIRAR_SOLO = 25000;
const SALTAR = 8000;
/* Lo que dura el anuncio del bingo antes de seguir. */
const ANUNCIO_BINGO = 3800;
/* Si la animación se atasca (pestaña oculta, mapa que no llega), se sigue. */
const TOPE_MUEVE = 35000;

type SinEntorno<T> = T extends unknown ? Omit<T, 'azar' | 'catalogo' | 'minimos' | 'duelos' | 'forzado' | 'juego'> : never;

interface Guardada { codigo: string; cuando: number; partida: Partida }

const escritos = new Map<string, Personaje>();

function guardarPartida(codigo: string, p: Partida) {
  if (p.jugadores.length !== escritos.size || p.jugadores.some((j) => escritos.get(j.id) !== j.personaje)) {
    const todos: Record<string, Personaje> = {};
    for (const j of p.jugadores) todos[j.id] = j.personaje;
    if (guardar(PERSONAJES, todos)) {
      escritos.clear();
      for (const j of p.jugadores) escritos.set(j.id, j.personaje);
    }
  }
  const partida = { ...p, jugadores: p.jugadores.map(({ personaje, ...j }) => j) };
  guardar(GUARDADA, { codigo, cuando: Date.now(), partida });
}

function recuperar(): { codigo: string; partida: Partida } {
  const g = leer<Guardada>(GUARDADA);
  const codigo = g && Sala.limpiarCodigo(g.codigo);
  if (!codigo || caducada(g!.cuando, Date.now()) || !g!.partida || !Array.isArray(g!.partida.jugadores)) return { codigo: Sala.nuevoCodigo(), partida: nueva() };
  const personajes = leer<Record<string, Personaje>>(PERSONAJES) ?? {};
  /* Si no cupo al guardarlo, uno de los hechos: la partida sigue. */
  const jugadores = g!.partida.jugadores.map((j) => ({ ...j, personaje: personajes[j.id] ?? { tipo: 'hecho' as const, nombre: 'Reina' } }));
  return { codigo, partida: reducir({ ...g!.partida, jugadores }, { t: 'recargada' }) };
}

function qr(texto: string): string {
  const q = qrcode(0, 'M');
  q.addData(texto);
  q.make();
  return q.createDataURL(8, 16);
}

export function Pantalla() {
  const [inicial] = useState(recuperar);
  const { codigo } = inicial;
  const partida = useRef(inicial.partida);
  const host = useRef<Anfitrion | null>(null);
  const [p, setP] = useState(partida.current);
  const [estado, setEstado] = useState<Estado>('conectando');
  const [cerrando, setCerrando] = useState(false);
  /* Con la sala cerrada ya no se guarda nada más. */
  const cerrada = useRef(false);
  const idJuego = p.turno ? p.turno.juego : p.fase === 'prueba' ? p.juegos[p.n] : undefined;
  const juego = useJuego(idJuego);
  const cargado = useRef(juego);
  cargado.current = juego;
  useDespierto();
  useDescargas();

  /* Lo del turno que no entra en la partida: las marcas y lo enviado en vivo. */
  const [marcas, setMarcas] = useState<Record<string, string>>({});
  const directo = useRef({ vistos: [] as [unknown, string][], oyen: new Set<(d: unknown, id: string) => void>() });
  const [vivo] = useState(() => (oye: (d: unknown, id: string) => void) => {
    directo.current.vistos.forEach(([d, id]) => oye(d, id));
    directo.current.oyen.add(oye);
    return () => { directo.current.oyen.delete(oye); };
  });

  /* Sin tocar la partida ni volver a pintar por cada mensaje en vivo. */
  const enDirecto = (de: string, m: any) => {
    const ahora = partida.current;
    if (!delTurno(ahora, de, m.id)) return;
    if (m.t === 'marca') {
      if (typeof m.m !== 'string') return;
      const texto = Array.from(m.m.slice(0, 100) as string).slice(0, MAX_NOMBRE).join('');
      setMarcas((antes) => (antes[de] === texto ? antes : { ...antes, [de]: texto }));
    /* En un duelo puede mandar cualquier participante; si no, solo el protagonista. */
    } else if ((cargado.current?.resolver ? !!ahora.turno!.papeles?.[de] : de === ahora.turno!.protagonista)
      && directo.current.vistos.length < MAX_VIVO && cargado.current?.validaVivo?.(m.d)) {
      directo.current.vistos.push([m.d, de]);
      /* Por si no llega su jugada: se apunta sin repintar, se guarda con el siguiente cambio. */
      const turno = ahora.turno!, juego = cargado.current!;
      if (juego.deVivo) (turno.ultimo || (turno.ultimo = {}))[de] = juego.deVivo(m.d);
      directo.current.oyen.forEach((oye) => oye(m.d, de));
    }
  };

  const [ajustes, setAjustes] = useState(() => limpiar(leer(SONIDO)));
  const ajustado = useRef(ajustes);
  const [despierto, setDespierto] = useState(true);
  /* La frase que toca decir en esta prueba. */
  const clave = p.fase === 'prueba' && p.turno && juego ? juego.voz?.(p.turno.reto) ?? p.turno.juego : undefined;
  const frase = useRef(clave);
  frase.current = clave;
  const instrucciones = () => {
    if (frase.current && habla(efectivo(ajustado.current).voz, partida.current.jugadores)) decir(frase.current);
  };

  const enviar = (id: string) => host.current?.enviar(id, { t: 'vista', vista: { ...vistaPara(partida.current, id), sonido: efectivo(ajustado.current) } });

  const ajustar = (v: Volumen) => {
    ajustado.current = v;
    guardar(SONIDO, v);
    volumen(efectivo(v));
    if (!efectivo(v).voz) callar();
    setAjustes(v);
    for (const c of host.current?.clientes() ?? []) enviar(c.id);
  };
  /* El gesto que despierta el audio solo despierta: no lo apaga. */
  const despertando = useRef(false);
  const silencio = () => {
    if (despertando.current) return;
    ajustar(alternar(ajustado.current));
    sonar('toque');
  };

  useEffect(() => {
    volumen(efectivo(ajustado.current));
    const toques = ['click', 'touchend', 'pointerup', 'keydown'];
    /* Cómo estaba al empezar el gesto: al soltar ya puede haber despertado. */
    const empiezan = ['mousedown', 'touchstart', 'keydown'];
    const empieza = () => { despertando.current = dormido() && !apagado(ajustado.current); };
    empiezan.forEach((t) => document.addEventListener(t, empieza, true));
    toques.forEach((t) => document.addEventListener(t, despertar, true));
    const dejar = alDespertar(setDespierto);
    return () => {
      empiezan.forEach((t) => document.removeEventListener(t, empieza, true));
      toques.forEach((t) => document.removeEventListener(t, despertar, true));
      dejar();
      musica(null);
    };
  }, []);

  useEffect(() => {
    const [pieza, baja] = musicaDe(p.fase, idJuego);
    flojo(baja);
    musica(pieza);
  }, [p.fase, idJuego]);

  /* Medio segundo después de salir el juego, una vez; al salir de la prueba se corta. */
  useEffect(() => {
    if (!clave) return;
    const t = window.setTimeout(instrucciones, 500);
    return () => { clearTimeout(t); callar(); };
  }, [clave, p.n]);

  /* Quién entra, quién está listo y quién ha hecho su jugada. */
  const gente = useRef(p.jugadores);
  useEffect(() => {
    const antes = gente.current;
    gente.current = p.jugadores;
    for (const j of p.jugadores) {
      const era = antes.find((x) => x.id === j.id);
      if (!era) sonar('entra');
      else if (j.listo && !era.listo) sonar('listo');
      /* En «En punto», oír cuándo para otro sería una pista. */
      else if (j.jugada !== undefined && era.jugada === undefined && p.turno?.juego !== 'en-punto') sonar('hecho');
    }
  }, [p.jugadores]);

  /* El único sitio donde cambia la partida. */
  const hacer = (a: SinEntorno<Accion>) => {
    if (cerrada.current) return false;
    const antes = partida.current;
    const despues = reducir(antes, { ...a, azar, catalogo: IDS, minimos: MINIMOS, duelos: DUELOS, forzado: DUELO, juego: cargado.current ?? undefined } as Accion);
    if (despues === antes) return false;
    partida.current = despues;
    if (despues.turno?.id !== antes.turno?.id) {
      directo.current.vistos = [];
      setMarcas({});
    }
    guardarPartida(codigo, despues);
    setP(despues);
    for (const c of host.current?.clientes() ?? []) enviar(c.id);
    return true;
  };

  useEffect(() => {
    guardarPartida(codigo, partida.current);
    host.current = Sala.anfitrion({
      id: PREFIJO + codigo,
      alEstado: setEstado,
      alHola: (c) => {
        hacer({ t: 'conectar', id: c.id });
        if (partida.current.jugadores.some((j) => j.id === c.id)) enviar(c.id);
      },
      alMensaje: (c, m) => {
        /* Cerrar desde el móvil: como el botón de aquí, y solo si lo pide quien manda. */
        if (m?.t === 'cerrar') {
          if (c.id === partida.current.master) cerrarSala();
          return;
        }
        if (m?.t === 'sonido') {
          const v = pedido(m);
          if (v && c.id === partida.current.master) ajustar(elegir(ajustado.current, v));
          return;
        }
        if (m?.t === 'repetir') {
          if (partida.current.jugadores.some((j) => j.id === c.id && j.ayudas && !j.espera)) instrucciones();
          return;
        }
        if (m?.t === 'marca' || m?.t === 'vivo') return enDirecto(c.id, m);
        /* Antes de guardarla, que el juego adelante sus cuentas: así puntuar no se hace de golpe. */
        const ahora = partida.current, j = cargado.current;
        if (m?.t === 'jugada' && m.jugada !== null && j?.prepara && delTurno(ahora, c.id, m.id)
          && ahora.jugadores.some((x) => x.id === c.id && x.jugada === undefined) && j.valida(m.jugada)) j.prepara(m.jugada, ahora.turno!.reto);
        const cambia = hacer({ t: 'movil', de: c.id, m });
        if (cambia && m.t === 'echar') host.current?.expulsar(m.id);
        /* A quien pide entrar se le contesta siempre, quepa o no. */
        else if (m?.t === 'entrar') enviar(c.id);
      },
      alSalir: (c) => hacer({ t: 'desconectar', id: c.id }),
    });
    return () => host.current?.cerrar();
  }, []);

  /* El reto se saca cuando el juego ya está descargado. */
  useEffect(() => {
    if (juego && p.fase === 'prueba' && !p.turno) hacer({ t: 'preparar', reto: juego.reto(Math.random, vezDe(partida.current)) });
  }, [juego, p.fase, p.turno]);

  useEffect(() => {
    if (p.fase !== 'cuenta' || !juego) return;
    const t = window.setTimeout(() => hacer({ t: 'finCuenta', id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}` }), CUENTA.length * PASO_CUENTA);
    return () => clearTimeout(t);
  }, [p.fase, juego]);

  useEffect(() => {
    if (p.fase !== 'juego' || !juego || !p.turno) return;
    const t = window.setTimeout(() => hacer({ t: 'tiempo', n: partida.current.n }), juego.limite(p.turno.reto));
    return () => clearTimeout(t);
  }, [p.fase, p.n, juego]);

  /* El revelado de un duelo dura lo que dice el juego; hasta entonces no hay tarjetas ni «Seguir». */
  const revela = p.fase === 'resultado' ? p.turno?.revela : undefined;
  useEffect(() => {
    if (!revela || !juego) return;
    const t = window.setTimeout(() => hacer({ t: 'revelado', n: partida.current.n }), revela);
    return () => clearTimeout(t);
  }, [revela, juego]);

  const suyo = p.fase === 'juego' ? p.turno?.protagonista : undefined;
  const sinProtagonista = !!suyo && !p.jugadores.some((j) => j.conectado && j.id === suyo);
  useEffect(() => {
    if (!sinProtagonista || !juego) return;
    const t = window.setTimeout(() => hacer({ t: 'sinProtagonista', n: partida.current.n }), SIN_PROTAGONISTA);
    return () => clearTimeout(t);
  }, [sinProtagonista, juego]);

  const sinMaster = p.jugadores.some((j) => j.conectado) && !p.jugadores.some((j) => j.conectado && j.id === p.master);
  useEffect(() => {
    if (!sinMaster) return;
    const t = window.setTimeout(() => hacer({ t: 'relevo' }), RELEVO);
    return () => clearTimeout(t);
  }, [sinMaster]);

  /* El plazo cuenta desde que la sala vuelve a estar abierta. */
  const esperando = !!p.esperando;
  useEffect(() => {
    if (!esperando || estado !== 'lista') return;
    const t = window.setTimeout(() => hacer({ t: 'yaNoEsperar' }), VUELTA);
    return () => clearTimeout(t);
  }, [esperando, estado]);

  const tab = p.tab;
  const enTablero = p.fase === 'tirada' || p.fase === 'mueve';
  const deTurno = p.fase === 'tirada' && tab ? p.jugadores.find((j) => j.id === tab.orden[tab.turnoDe]) : undefined;
  const hayAlguien = p.jugadores.some((j) => j.conectado);
  useEffect(() => {
    if (!deTurno || !hayAlguien || esperando) return;
    const tirada = partida.current.tab!.tirada;
    const t = window.setTimeout(() => hacer({ t: 'tirarSolo', tirada }), deTurno.conectado ? TIRAR_SOLO : SALTAR);
    return () => clearTimeout(t);
  }, [p.fase, tab?.tirada, deTurno?.id, deTurno?.conectado, hayAlguien, esperando]);

  /* Sin pasos (pantalla recargada a medias) no hay nada que animar. Con bingo se espera a
     anunciarlo, después de la copa si se está celebrando. */
  const finMueve = (tirada: number) => hacer({ t: 'finMueve', tirada });
  const [celebrando, setCelebrando] = useState(false);
  const hayBingo = p.fase === 'mueve' && !!tab?.bingo && tab.bingo.tirada === tab.tirada;
  useEffect(() => {
    if (p.fase !== 'mueve' || !tab || (hayBingo && celebrando)) return;
    const { tirada } = tab;
    const t = window.setTimeout(() => finMueve(tirada), hayBingo ? ANUNCIO_BINGO : tab.pasos.length ? TOPE_MUEVE : 0);
    return () => clearTimeout(t);
  }, [p.fase, tab?.tirada, hayBingo, celebrando]);

  /* El mapa pesa: se pide ya en la sala. */
  useEffect(() => {
    if (p.modo === 'tablero') precargarMapa(p.jugadores).catch(() => {});
  }, [p.modo, p.jugadores.length]);

  const botonCerrar = useRef<HTMLButtonElement>(null);
  const botonNo = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (cerrando) botonNo.current?.focus(); }, [cerrando]);
  /* Con el mando de la tele: la primera flecha elige el aspa (o «No»), y las siguientes pasan de uno a otro. */
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      const botones = Array.from(document.querySelectorAll<HTMLButtonElement>(cerrando ? '.confirma button' : '.cerrar'));
      const i = botones.indexOf(document.activeElement as HTMLButtonElement);
      if (e.key === 'Escape') setCerrando(false);
      else if ((e.key === 'm' || e.key === 'M') && !cerrando) silencio();
      else if (e.key.indexOf('Arrow') === 0 && botones.length) {
        e.preventDefault();
        const paso = e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 1;
        if (i >= 0) botones[(i + paso + botones.length) % botones.length]!.focus();
        else (cerrando ? botones[0] : botonCerrar.current)!.focus();
      } else if (e.key === 'Enter') {
        if (despertando.current) e.preventDefault();
        else if (i < 0) (cerrando ? botones[0] : botonCerrar.current)?.focus();
      }
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [cerrando]);

  const cerrarSala = () => {
    cerrada.current = true;
    guardar(GUARDADA, null);
    guardar(PERSONAJES, null);
    host.current?.despedir();
    window.setTimeout(() => { location.href = location.pathname; }, 700);
  };

  const url = `${location.origin}${location.pathname}?sala=${codigo}`;
  const [codigoQr] = useState(() => qr(url));

  return (
    <div class="pantalla">
      {p.fase === 'sala' && <Espera p={p} codigo={codigo} qr={codigoQr} />}
      {p.fase === 'prueba' && <PruebaDeJuego p={p} juego={juego} />}
      {p.fase === 'cuenta' && <Cuenta p={p} />}
      {p.fase === 'juego' && <Juego p={p} juego={juego} vivo={vivo} marcas={marcas} />}
      {p.fase === 'resultado' && (revela ? <Revelacion key={p.n} p={p} juego={juego} /> : <Resultados key={p.n} p={p} juego={juego} />)}
      {p.fase === 'final' && <Final p={p} />}
      {enTablero && tab && <Escena p={p} finMueve={finMueve} celebrando={setCelebrando} />}
      {hayBingo && !celebrando && <AnuncioBingo key={tab!.tirada} p={p} />}
      {estado !== 'lista' && <p class="aviso" role="status">{estado === 'conectando' ? 'Abriendo la sala…' : estado === 'ocupada' ? 'La sala está abierta en otra pestaña' : 'Sin internet: no puede entrar nadie nuevo'}</p>}
      {!despierto && !apagado(ajustes) && <p class="pide-sonido" role="status">Toca para el sonido</p>}
      <button type="button" class="cerrar altavoz" aria-label={apagado(ajustes) ? 'Activar el sonido' : 'Quitar el sonido'} aria-pressed={apagado(ajustes)} onClick={silencio}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M3 9h4l6-5v16l-6-5H3z" fill="#17324d" />
          <path d={apagado(ajustes) ? 'M16 9l6 6M22 9l-6 6' : 'M16 8.500q3 3.500 0 7M19 6q5 6 0 12'} fill="none" stroke="#17324d" stroke-width="2.400" stroke-linecap="round" />
        </svg>
      </button>
      <button ref={botonCerrar} type="button" class="cerrar" aria-label="Cerrar la sala" onClick={() => setCerrando(true)}>
        <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 3l14 14M17 3L3 17" stroke="#17324d" stroke-width="4" stroke-linecap="round" /></svg>
      </button>
      {cerrando && (
        <div class="confirma">
          <div>
            <h2>¿Cerrar la sala?</h2>
            <p>Se pierde la partida y todos tendrán que volver a entrar.</p>
            <button ref={botonNo} type="button" onClick={() => { setCerrando(false); botonCerrar.current?.focus(); }}>No, seguir</button>
            <button type="button" class="si" onClick={cerrarSala}>Sí, cerrar</button>
          </div>
        </div>
      )}
    </div>
  );
}
