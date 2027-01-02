/* «Vaqueros»: el duelo de cada uno en su móvil y, en la tele, los disparos de corcho. */
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import {
  DUELO_MS, ENTRA_MS, ENTREGA_MS, ESPERA_MAX, ESPERA_MIN, TOPE, TURNO_MS,
  duelos, medida, segundos, vaqueros, type Amago, type Jugada, type Reto,
} from './vaqueros-reglas.ts';
import type { Juego, PropsMovil, PropsPantalla } from './tipos.ts';
import { recordado } from './guardado.ts';
import { sonar } from '../sonido/sonido.ts';
import { Feria } from '../feria.tsx';
import './vaqueros.css';

const O = '#17324d', C = '#fff8e6';

/* ---------- Dibujos ---------- */

const Campana = () => (
  <svg class="vq-campana" viewBox="0 0 100 100" aria-hidden="true">
    <g stroke={O} stroke-width="5" stroke-linejoin="round" stroke-linecap="round">
      <path d="M9 34q2-12 11-19M91 34q-2-12-11-19M5 56l9-2M95 56l-9-2" fill="none" />
      <circle cx="50" cy="80" r="10" fill="#c9772f" />
      <circle cx="50" cy="16" r="8" fill="#ffcf3f" />
      <path d="M18 76q12-10 13-28 2-28 19-28t19 28q1 18 13 28z" fill="#ffcf3f" />
      <path d="M41 30q-5 6-5 20" fill="none" stroke="#fff" />
      <path d="M14 75h72v9H14z" fill="#e9a522" />
    </g>
  </svg>
);

const Flor = () => (
  <svg class="vq-flor" viewBox="0 0 60 60" aria-hidden="true">
    <g stroke={O} stroke-width="3.5" stroke-linejoin="round">
      {[0, 72, 144, 216, 288].map((a) => <ellipse key={a} cx="30" cy="15" rx="11" ry="14" fill="#f0476b" transform={`rotate(${a} 30 30)`} />)}
      <circle cx="30" cy="30" r="10" fill="#ffcf3f" />
    </g>
  </svg>
);

const Dedo = ({ clase }: { clase: string }) => (
  <svg class={clase} viewBox="0 0 60 80" aria-hidden="true">
    <path d="M20 78C8 62 2 50 6 45s10 1 14 7V10c0-9 13-9 13 0v24c3-5 11-4 12 2 4-3 10-1 10 5v20c0 9-4 13-6 17z" fill="#ffd9b3" stroke={O} stroke-width="4" stroke-linejoin="round" />
  </svg>
);

const Gallina = () => (
  <svg viewBox="0 0 70 60" aria-hidden="true">
    <g stroke={O} stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round">
      <path d="M28 46l-4 11h-6M40 46l3 11h7" fill="none" />
      <path d="M8 14q4 12 16 14 10 2 18-6 0-16 10-16t10 14q2 22-14 28-22 8-34-4Q6 36 8 14z" fill={C} />
      <path d="M46 8q0-7 6-4 3-5 7 0 6 0 2 7" fill="#e0443e" />
      <path d="M62 18l8 4-9 4z" fill="#ffb62e" />
      <path d="M22 34q10 10 22 0" fill="none" />
    </g>
    <circle cx="54" cy="17" r="3" fill={O} />
  </svg>
);

const Planta = () => (
  <svg viewBox="0 0 60 60" aria-hidden="true">
    <g fill="none" stroke-linecap="round">
      <g stroke={O} stroke-width="7"><circle cx="30" cy="30" r="25" /><path d="M10 18q30-4 42 26M8 38q22-34 44-18M20 52Q14 22 40 8M46 50Q16 46 14 16" /></g>
      <g stroke="#d99a55" stroke-width="3"><circle cx="30" cy="30" r="25" /><path d="M10 18q30-4 42 26M8 38q22-34 44-18M20 52Q14 22 40 8M46 50Q16 46 14 16" /></g>
    </g>
  </svg>
);

/* El desierto del móvil, con un cactus que mira de reojo. */
function Desierto({ susto }: { susto: boolean }) {
  return (
    <svg class="vq-desierto" viewBox="0 60 300 265" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
      <path d="M-400-400h1100v800H-400z" fill="#a9dcf5" />
      <circle cx="236" cy="96" r="30" fill="#ffcf3f" stroke={O} stroke-width="4" />
      <g fill="#e08a54" stroke={O} stroke-width="4" stroke-linejoin="round">
        <path d="M-400 262v-40h90l20-26h60l14 66zM-10 262l8-62h48l6 30h18l8 32zM196 262l12-42h20l6-28h46l10 44h20v26zM330 262l14-56h40l8 24h50l12 32zM520 262l10-36h170v36z" />
      </g>
      <path d="M-400 262q200-14 350-4q100-18 200 0t200-4q150-6 350 8v140H-400z" fill="#f3cd80" stroke={O} stroke-width="4" />
      <path d="M20 288h34M230 308h42M52 322h22M208 276h20" stroke="#d99a55" stroke-width="5" stroke-linecap="round" />
      <ellipse cx="150" cy="300" rx="70" ry="11" fill={O} opacity=".25" />
      <g stroke={O} stroke-linecap="round" fill="none">
        <path d="M150 292V128M150 232H104V176M150 204h46v-52" stroke-width="44" />
        <path d="M150 292V128M150 232H104V176M150 204h46v-52" stroke="#43b04a" stroke-width="34" />
        <path d="M141 284V130M97 226v-48M189 198v-44" stroke="#7fd36a" stroke-width="6" />
        <path d="M167 250l8-4M163 138l9 3M92 196l-8-3M209 174l9-4M132 268l-9 3" stroke-width="4" />
      </g>
      <g stroke={O} stroke-width="3.5">
        <ellipse cx="139" cy="150" rx="10" ry={susto ? 15 : 11} fill="#fff" />
        <ellipse cx="164" cy="150" rx="10" ry={susto ? 15 : 11} fill="#fff" />
        <g fill={O}><circle cx={susto ? 140 : 143} cy="152" r="4" /><circle cx={susto ? 163 : 168} cy="152" r="4" /></g>
        {susto ? <ellipse cx="152" cy="182" rx="9" ry="12" fill={O} /> : <path d="M140 178q12 8 24 0" fill="none" stroke-linecap="round" />}
        <path d="M150 108q-16-16-2-18 2-10 12-2 12 0 2 14z" fill="#f0476b" />
      </g>
    </svg>
  );
}

/* Un personaje de vaquero: sombrero, pantalón (con los calzoncillos debajo) y pistola de corchos. */
function Vaquero({ imagen, lado }: { imagen: string; lado: 0 | 1 }) {
  return (
    <div class={`vq-tipo vq-lado${lado}`}>
      <img src={imagen} alt="" />
      <svg class="vq-calzon" viewBox="0 0 100 70" aria-hidden="true">
        <path d="M8 6h84l6 44-34 4-14-22-14 22-34-4z" fill="#fff" stroke={O} stroke-width="6" stroke-linejoin="round" />
        <g fill="#f0476b">{[[26, 24], [74, 24], [22, 43], [78, 43], [50, 18]].map(([x, y]) => <path key={`${x}-${y}`} d={`M${x} ${y! + 6}l-6-6q-1-6 6-2 7-4 6 2z`} />)}</g>
      </svg>
      <svg class="vq-pantalon" viewBox="0 0 100 70" aria-hidden="true">
        <path d="M10 6h80l8 60H62L50 30 38 66H2z" fill="#2f6fed" stroke={O} stroke-width="6" stroke-linejoin="round" />
        <path d="M9 7h82v12H9z" fill="#8a4a1c" stroke={O} stroke-width="5" />
        <rect x="41" y="4" width="18" height="18" rx="4" fill="#ffcf3f" stroke={O} stroke-width="4" />
      </svg>
      <svg class="vq-sombrero" viewBox="0 0 120 70" aria-hidden="true">
        <g stroke={O} stroke-width="5" stroke-linejoin="round">
          <path d="M32 52Q28 4 46 6q14 10 28 0 18-2 14 46z" fill="#b87a3a" />
          <path d="M31 40q29 8 58 0l1 11q-30 9-60 0z" fill="#f0476b" />
          <path d="M3 42q22 22 57 15 35 7 57-15 2 26-57 27Q1 68 3 42z" fill="#b87a3a" />
        </g>
      </svg>
      <svg class="vq-pistola" viewBox="0 0 70 50" aria-hidden="true">
        <g stroke={O} stroke-width="4.5" stroke-linejoin="round">
          <path d="M8 22l16 2-4 24-16-4z" fill="#8a4a1c" />
          <path d="M6 8h44v18H6z" fill="#ff9f2e" />
          <path d="M50 11h10v12H50z" fill="#d5deea" />
          <path d="M57 10h11v14H57z" fill="#d99a55" />
          <circle cx="13" cy="30" r="9" fill="#ffd9b3" />
        </g>
      </svg>
    </div>
  );
}

/* ---------- Móvil ---------- */

interface Marcha { desde: number; toques: (number | null)[]; perdon: boolean }
type Fase = 'espera' | 'ya' | 'tocado' | 'tarde' | 'fin';

interface PropsMesa {
  esperas: number[];
  amagos: { que: Amago['que']; en: number }[];
  ayuda: boolean;
  partida: string;
  alTerminar(j: Jugada | null): void;
  alMarcar?(texto: string): void;
  conexion?: number;
  /** Práctica: un duelo suelto que se puede repetir. */
  otra?(): void;
}

const dicho = (ms: number) => (ms < 0 ? '¡Antes!' : ms >= TOPE ? 'Tarde' : segundos(ms));

function Mesa({ esperas, amagos, ayuda, partida, alTerminar, alMarcar, conexion, otra }: PropsMesa) {
  const [tanda] = useState(() => {
    const caja = recordado<Marcha>(partida, () => ({ desde: Date.now(), toques: esperas.map(() => null), perdon: false }));
    const { desde } = caja.valor;
    const inicio = performance.now() - Math.max(0, Date.now() - desde);
    const reloj = () => Math.max(performance.now() - inicio, Date.now() - desde);
    /* Cuándo se pintó cada señal. Si al recargar ya había salido, cuenta la hora prevista. */
    const pintada: number[] = [];
    const t = reloj();
    esperas.forEach((e, i) => {
      const senal = i * DUELO_MS + e;
      if (t >= senal) pintada[i] = performance.now() - (t - senal);
    });
    return { caja, reloj, pintada };
  });

  /* Lo que ha pasado desde la hora prevista de la señal del duelo i. */
  const desdeHora = (i: number) => tanda.reloj() - (i * DUELO_MS + esperas[i]!);

  const momento = () => {
    const t = tanda.reloj();
    const i = Math.min(esperas.length - 1, Math.floor(t / DUELO_MS));
    const local = t - i * DUELO_MS;
    const toque = tanda.caja.valor.toques[i]!;
    const amago = amagos[i];
    const pasa = !!amago && local >= amago.en && local < amago.en + 700;
    const fase: Fase = !otra && t >= ENTREGA_MS ? 'fin' : toque !== null ? 'tocado'
      : local < esperas[i]! ? 'espera' : local < esperas[i]! + TOPE ? 'ya' : 'tarde';
    return { i, fase, pasa, toque };
  };
  const ahora = momento();
  const { i, fase, toque } = ahora;
  const [, setTic] = useState(0);
  const repinta = () => setTic((n) => n + 1);
  const visto = useRef('');
  visto.current = `${i} ${fase} ${ahora.pasa}`;
  const [aviso, setAviso] = useState(-1);
  const avisado = useRef(false);

  /* Solo repinta al cambiar de momento. */
  useEffect(() => {
    let cuadro = 0;
    const mira = () => {
      const m = momento();
      if (`${m.i} ${m.fase} ${m.pasa}` !== visto.current) repinta();
    };
    const gira = () => { mira(); cuadro = requestAnimationFrame(gira); };
    gira();
    const espera = otra ? 0 : window.setTimeout(mira, Math.max(0, ENTREGA_MS - tanda.reloj()) + 20);
    document.addEventListener('visibilitychange', mira);
    window.addEventListener('pageshow', mira);
    return () => {
      cancelAnimationFrame(cuadro);
      clearTimeout(espera);
      document.removeEventListener('visibilitychange', mira);
      window.removeEventListener('pageshow', mira);
    };
  }, []);

  /* El tiempo se mide desde el cuadro que pinta la señal. */
  useLayoutEffect(() => {
    if (fase !== 'ya' || tanda.pintada[i] !== undefined) return;
    /* Un cuadro que llega muy tarde (el móvil dormido) no regala tiempo. */
    const c = requestAnimationFrame(() => {
      const tarde = desdeHora(i);
      tanda.pintada[i] = performance.now() - (tarde > 100 ? tarde : 0);
    });
    return () => cancelAnimationFrame(c);
  }, [i, fase]);

  useEffect(() => {
    const { toques } = tanda.caja.valor;
    const acabado = fase === 'fin' || (!!otra && (fase === 'tocado' || fase === 'tarde'));
    if (!acabado || avisado.current) return;
    avisado.current = true;
    alTerminar(toques.some((ms) => ms !== null) ? toques.map((ms) => ms ?? TOPE) : null);
  }, [fase]);
  useEffect(() => alMarcar?.(fase === 'fin' ? 'Listo' : `Duelo ${i + 1}`), [i, fase === 'fin', conexion]);

  const dispara = () => {
    const m = momento();
    if (m.fase === 'fin' || m.toque !== null) return;
    const pintada = tanda.pintada[m.i];
    const tarde = desdeHora(m.i);
    const ms = m.fase === 'tarde' ? TOPE
      : medida(pintada !== undefined ? performance.now() - pintada : tarde > 100 ? tarde : 0, ayuda);
    const v = tanda.caja.valor;
    if (ms < 0 && ayuda && !v.perdon) {
      tanda.caja.cambiar({ desde: v.desde, toques: v.toques, perdon: true });
      setAviso(m.i);
    } else {
      const toques = v.toques.slice();
      toques[m.i] = ms;
      tanda.caja.cambiar({ desde: v.desde, toques, perdon: v.perdon });
    }
    repinta();
  };
  /* Solo el primer dedo. iOS 12 no tiene PointerEvent. */
  const toca = 'PointerEvent' in window
    ? { onPointerDown: (e: PointerEvent) => { if (e.isPrimary) dispara(); } }
    : { onTouchStart: (e: TouchEvent) => { e.preventDefault(); if (e.touches.length === 1) dispara(); } };

  const tocado = fase === 'tocado';
  const nota = fase === 'fin' ? 'Mira la pantalla'
    : tocado ? (toque! < 0 ? 'Te has adelantado' : toque! >= TOPE ? 'Muy tarde' : '¡Buen tiro!')
      : fase === 'ya' ? '¡Toca!' : fase === 'tarde' ? 'Muy tarde' : aviso === i ? '¡Todavía no!' : 'Toca cuando suene la campana';

  return (
    <div class={`vq-movil${otra ? ' vq-practica' : ''}${fase === 'fin' ? ' vq-fin' : ''}`}>
      {!otra && (
        <ol class="vq-tres">
          {tanda.caja.valor.toques.map((ms, k) => (
            <li key={k} class={`${k === i && fase !== 'fin' ? 'vq-este' : ''}${ms === null ? '' : ms < 0 || ms >= TOPE ? ' vq-mal' : ' vq-bien'}`}>
              <small>Duelo {k + 1}</small>
              <b>{ms !== null ? dicho(ms) : k < i || fase === 'fin' ? '—' : '?'}</b>
            </li>
          ))}
        </ol>
      )}
      <button type="button" class="vq-escena" aria-label="Disparar" {...toca} onClick={(e) => { if (e.detail === 0) dispara(); /* con teclado */ }}>
        <Desierto susto={fase === 'ya' || (tocado && toque! < 0)} />
        {ahora.pasa && fase !== 'fin' && (
          <div class={`vq-amago vq-${amagos[i]!.que}`} key={i}><div>{amagos[i]!.que === 'gallina' ? <Gallina /> : <Planta />}</div></div>
        )}
        {fase === 'ya' && <span class="vq-senal"><Campana /><b>¡YA!</b></span>}
        {(tocado || fase === 'tarde') && (
          <span class={`vq-tiempo${!tocado || toque! < 0 || toque! >= TOPE ? ' vq-mal' : ''}`} key={i}>
            {tocado && toque! < 0 && <Flor />}
            <b>{tocado ? dicho(toque!) : 'Tarde'}</b>
          </span>
        )}
      </button>
      <p class={`vq-nota${aviso === i && fase === 'espera' ? ' vq-roja' : ''}`}>{nota}</p>
      {otra && (tocado || fase === 'tarde') && <button type="button" class="vq-boton" onClick={otra}>Otra vez</button>}
    </div>
  );
}

function Movil({ reto, ayuda, practica, partida, alTerminar, alMarcar, conexion, papel }: PropsMovil<Reto, Jugada>) {
  const equipo = papel?.equipo ?? 0;
  /* En la práctica la espera es otra cada vez: las del reto no se enseñan. */
  const [intento, setIntento] = useState<{ n: number; espera: number; en: number; que: Amago['que'] } | null>(null);
  const otro = () => {
    const espera = Math.round(ESPERA_MIN + Math.random() * (ESPERA_MAX - ESPERA_MIN));
    setIntento((v) => ({ n: v ? v.n + 1 : 0, espera, en: 600 + Math.random() * (espera - 1300), que: Math.random() < 0.5 ? 'gallina' : 'planta' }));
  };
  if (!practica) {
    return <Mesa esperas={reto.esperas[equipo]} amagos={reto.amagos.map((a) => ({ que: a.que, en: a.en[equipo] }))} ayuda={ayuda} partida={partida} alTerminar={alTerminar} alMarcar={alMarcar} conexion={conexion} />;
  }
  if (intento) {
    return <Mesa key={intento.n} esperas={[intento.espera]} amagos={reto.amagos.length ? [intento] : []} ayuda={ayuda} partida="" alTerminar={alTerminar} otra={otro} />;
  }
  return (
    <div class="vq-movil vq-practica">
      <div class="vq-escena"><Desierto susto={false} /><span class="vq-muestra"><Campana /></span></div>
      <p class="vq-nota">Toca cuando suene la campana</p>
      <button type="button" class="vq-boton" onClick={otro}>Probar</button>
    </div>
  );
}

/* ---------- Pantalla y demostración ---------- */

/* Espalda contra espalda, sin ninguna señal. */
function Pantalla({ equipos }: PropsPantalla<Reto>) {
  return (
    <div class="vq-pantalla">
      <div class="vq-plaza">
        <i class="vq-sol" />
        <i class="vq-suelo" />
        {equipos && ([0, 1] as const).map((e) => equipos[e][0] && <Vaquero key={e} lado={e} imagen={equipos[e][0]!.imagen} />)}
        <div class="vq-rueda"><div><Planta /></div></div>
      </div>
    </div>
  );
}

/* Campana y toque, bien; toque antes, flor. Todo en CSS. */
function Demo(_: PropsPantalla<Reto>) {
  return (
    <div class="vq-demo" aria-hidden="true">
      <div class="vq-carta">
        <div class="vq-d-campana"><Campana /></div>
        <Dedo clase="vq-d-dedo" />
        <b class="vq-d-si">✓</b>
      </div>
      <div class="vq-carta">
        <div class="vq-d-flor"><Flor /></div>
        <div class="vq-d-campana vq-d-despues"><Campana /></div>
        <Dedo clase="vq-d-dedo vq-d-pronto" />
        <b class="vq-d-no">✗</b>
      </div>
    </div>
  );
}

/* ---------- Revelado ---------- */

type Momento = 'entra' | 'espera' | 'ya' | 'tiro' | 'dado' | 'final';

interface PropsRevelado {
  jugadas: (Parameters<typeof duelos>[0][number] & { nombre: string; imagen: string })[];
  desenlace: { gana: 0 | 1 };
}

function Revelado({ jugadas, desenlace }: PropsRevelado) {
  const [lista] = useState(() => duelos(jugadas));
  const [paso, setPaso] = useState<{ i: number; m: Momento }>({ i: 0, m: 'entra' });

  useEffect(() => {
    const esperas: number[] = [];
    const luego = (ms: number, hacer: () => void) => esperas.push(window.setTimeout(hacer, ms));
    lista.forEach((d, i) => {
      const t = ENTRA_MS + i * TURNO_MS;
      const en = (ms: number, m: Momento) => luego(t + ms, () => setPaso({ i, m }));
      en(0, 'espera');
      if (d.ms[0] < 0 || d.ms[1] < 0) luego(t + 350, () => sonar('pierde'));
      en(800, 'ya');
      luego(t + 800, () => sonar('ya'));
      en(1150, 'tiro');
      luego(t + 1150, () => sonar('toque', { tono: 0.6 }));
      en(1450, 'dado');
      luego(t + 1450, () => sonar(d.gana === null ? 'paso' : 'pierde'));
    });
    luego(ENTRA_MS + lista.length * TURNO_MS, () => {
      setPaso({ i: lista.length - 1, m: 'final' });
      sonar('copa');
    });
    return () => esperas.forEach(clearTimeout);
  }, []);

  const { i, m } = paso;
  const d = lista[i]!;
  const gente = [0, 1].map((e) => jugadas.filter((j) => j.papel.equipo === e)[0]);
  const dado = m === 'dado' || m === 'final';
  const ganados = (e: number) => lista.slice(0, dado ? i + 1 : i).filter((x) => x.gana === e).length;
  const titular = gente[desenlace.gana] ? `¡Gana ${gente[desenlace.gana]!.nombre}!` : '';

  return (
    <div class={`vq-rev vq-r-${m}`}>
      <Feria />
      <div class="vq-escenario">
        <i class="vq-sol" />
        <i class="vq-suelo" />
        <p class={`vq-rotulo${m === 'final' && titular.length > 12 ? ' vq-largo' : ''}`} key={m === 'final' ? 'fin' : `d${i}`}>
          {m === 'final' ? titular : m === 'entra' ? '¡Duelo!' : `Duelo ${i + 1}`}
        </p>
        {(m === 'ya' || m === 'tiro') && <div class="vq-r-campana"><Campana /><b>¡YA!</b></div>}
        {([0, 1] as const).map((e) => {
          const j = gente[e];
          if (!j) return null;
          const antes = m !== 'entra' && m !== 'final' && d.ms[e] < 0;
          const dispara = (m === 'tiro' || m === 'dado') && d.ms[e] >= 0 && (d.gana === e || (d.gana === null && d.ms[e] < TOPE));
          const herido = m === 'dado' && d.gana === 1 - e;
          const pierde = m === 'final' && desenlace.gana !== e;
          const clases = `vq-rival vq-r${e}${herido ? ' vq-herido' : ''}${pierde ? ' vq-pierde' : ''}${m === 'final' && !pierde ? ' vq-gana' : ''}${dispara && m === 'tiro' ? ' vq-retrocede' : ''}`;
          return (
            <div class={clases} key={e}>
              <Vaquero lado={e} imagen={j.imagen} />
              {antes && <div class="vq-r-flor" key={i}><Flor /></div>}
              {dispara && <div class={`vq-corcho${d.gana === null ? ' vq-choca' : ''}`} key={`c${i}`}><i /></div>}
              <p class="vq-nombre">{j.nombre}</p>
              <p class="vq-puntos">{[0, 1].map((k) => <i key={k} class={k < ganados(e) ? 'vq-lleno' : ''} />)}</p>
              {dado && m !== 'final' && <p class={`vq-marca${d.gana === e ? ' vq-mejor' : ''}`}>{dicho(d.ms[e])}</p>}
            </div>
          );
        })}
        {dado && m !== 'final' && d.gana === null && <p class="vq-tablas">Tablas</p>}
      </div>
    </div>
  );
}

export { vaqueros };
export const juego: Juego<Reto, Jugada> = { ...vaqueros, sinTerminar: 'Sin disparar', Movil, Pantalla, Demo, Revelado };
