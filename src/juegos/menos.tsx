/* «La menos pensada»: se eligen cinco puertas en secreto y la tele enseña, ronda a ronda, quién cobra y por qué. */
import { useEffect, useState } from 'preact/hooks';
import {
  ABRE_MS, CUENTA_MS, ELIGE_MS, ENTRA_MS, NOMBRES, PUERTAS, REVELA_MS, RONDAS, RONDA_MS,
  completa, estrellas, menos, partida as rondasDe, puertaAlAzar, ronda, type Jugada, type Puerta, type Reto, type Ronda,
} from './menos-reglas.ts';
import type { Juego, PropsMovil, PropsPantalla } from './tipos.ts';
import { recordado } from './guardado.ts';
import { Feria } from '../feria.tsx';
import { sonar } from '../sonido/sonido.ts';
import './menos.css';

const O = '#17324d', CREMA = '#fff8e6';
const TONOS = ['#e0493f', '#2f7fe0', '#37a84e'];

/* ---------- Dibujos ---------- */

const ESTRELLA = 'M20 3l5 11 12 1.5-9 8.5 2.5 12L20 30l-10.5 6 2.5-12-9-8.5L15 14z';
const Estrella = () => (
  <svg class="mn-estrella" viewBox="0 0 40 40" aria-hidden="true">
    <path d={ESTRELLA} fill="#ffcf3f" stroke={O} stroke-width="3.5" stroke-linejoin="round" />
  </svg>
);
const Estrellas = ({ n }: { n: number }) => <span class="mn-estrellas">{Array.from({ length: n }, (_, i) => <Estrella key={i} />)}</span>;

/* El sol, el pez y la herradura, en un cuadro de 60 × 60. */
function Figura({ p }: { p: number }) {
  if (p === 0) {
    return (
      <g stroke={O} stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round">
        <path d="M30 2l5 10 10-5-1 11 12 1-8 9 9 8-11 3 4 11-11-2-2 12-7-9-7 9-2-12-11 2 4-11-11-3 9-8-8-9 12-1-1-11 10 5z" fill="#ffcf3f" />
        <circle cx="30" cy="30" r="13" fill="#ffe27a" />
        <path d="M25 27v1M35 27v1M24 34q6 6 12 0" fill="none" />
      </g>
    );
  }
  if (p === 1) {
    return (
      <g stroke={O} stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round">
        <path d="M40 30l17-15q-5 15 0 30z" fill="#ffcf3f" />
        <path d="M3 30Q14 11 30 13t17 17q-1 15-17 17T3 30z" fill="#a9dcf5" />
        <path d="M25 14q8-10 16-4l-5 9z" fill="#ffcf3f" />
        <circle cx="15" cy="27" r="5" fill="#fff" />
        <path d="M14 27v1M8 37q5 3 9-1M29 23q6 7 0 14" fill="none" />
      </g>
    );
  }
  return (
    <g stroke-linejoin="round" stroke-linecap="round">
      <path d="M13 52C2 34 5 5 30 5s28 29 17 47" fill="none" stroke={O} stroke-width="17" />
      <path d="M13 52C2 34 5 5 30 5s28 29 17 47" fill="none" stroke="#dfe6ee" stroke-width="10" />
      <path d="M12 40v1M12 25v1M21 15v1M39 15v1M48 25v1M48 40v1" stroke={O} stroke-width="4.5" />
    </g>
  );
}
const Signo = ({ p }: { p: number }) => <svg class="mn-signo" viewBox="0 0 60 60" aria-hidden="true"><Figura p={p} /></svg>;

/* El marco con lo oscuro de dentro y, encima, la hoja de madera pintada, que se abre sobre su bisagra. */
function Porton({ p, largo = 0 }: { p: number; largo?: number }) {
  const caja = `0 0 100 ${130 + largo}`;
  return (
    <div class="mn-porton">
      <svg viewBox={caja} aria-hidden="true">
        <path d={`M4 ${127 + largo}V48a46 46 0 0 1 92 0v${79 + largo}z`} fill="#c9bda3" stroke={O} stroke-width="4" stroke-linejoin="round" />
        <path d={`M12 ${127 + largo}V49a38 38 0 0 1 76 0v${78 + largo}z`} fill="#2a1c33" stroke={O} stroke-width="3" />
        <path d="M5 42l9 3M19 16l6 7M50 3v9M81 16l-6 7M95 42l-9 3M4 80h8M88 80h8" stroke={O} stroke-width="2.5" />
        <path d={`M2 ${127 + largo}h96`} stroke={O} stroke-width="6" stroke-linecap="round" />
      </svg>
      <div class="mn-hoja">
        <svg viewBox={caja} aria-hidden="true">
          <path d={`M13 ${126 + largo}V49a37 37 0 0 1 74 0v${77 + largo}z`} fill={TONOS[p]} stroke={O} stroke-width="3.5" />
          <path d={`M31 19v${106 + largo}M50 13v${112 + largo}M69 19v${106 + largo}`} stroke={O} stroke-width="2" opacity=".35" />
          <path d={`M19 ${122 + largo}V50a31 31 0 0 1 20-29`} fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".4" />
          <path d={`M13 58h14M13 ${108 + largo}h14`} stroke={O} stroke-width="6" stroke-linecap="round" />
          <circle cx="50" cy={65 + largo / 4} r="27" fill={CREMA} stroke={O} stroke-width="3.5" />
          <g transform={`translate(29 ${44 + largo / 4}) scale(.7)`}><Figura p={p} /></g>
          <circle cx="76" cy={95 + largo * 0.6} r="5.5" fill="#ffcf3f" stroke={O} stroke-width="3" />
        </svg>
      </div>
    </div>
  );
}

const Cabra = () => (
  <svg viewBox="0 0 120 120" aria-hidden="true">
    <g stroke={O} stroke-width="4" stroke-linejoin="round" stroke-linecap="round">
      <path d="M43 36C38 12 20 5 4 14c14 1 22 11 24 30zM77 36c5-24 23-31 39-22-14 1-22 11-24 30z" fill="#d9a15a" />
      <path d="M33 47C16 40 6 47 4 58c13 6 25 3 33-3zM87 47c17-7 27 0 29 11-13 6-25 3-33-3z" fill="#e9dfc8" />
      <path d="M60 24c22 0 33 15 30 34l-9 29q-5 21-21 21T39 87l-9-29c-3-19 8-34 30-34z" fill={CREMA} />
      <path d="M50 103q4 16 10 16t10-16q-10 7-20 0z" fill="#e9dfc8" />
      <ellipse cx="60" cy="86" rx="19" ry="16" fill="#f3b9a8" />
      <circle cx="46" cy="54" r="9" fill="#ffcf3f" /><circle cx="74" cy="54" r="9" fill="#ffcf3f" />
      <path d="M41 54h10M69 54h10" stroke-width="5" />
      <path d="M33 38l22 11M87 38L65 49" stroke-width="6" />
      <path d="M53 80v3M67 80v3M50 92q10 7 20 0" fill="none" />
    </g>
  </svg>
);

const Dado = () => (
  <svg class="mn-dado" viewBox="0 0 40 40" aria-hidden="true">
    <rect x="4" y="4" width="32" height="32" rx="8" fill="#fff" stroke={O} stroke-width="3.5" />
    <g fill={O}>{[[13, 13], [27, 13], [20, 20], [13, 27], [27, 27]].map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="3.3" />)}</g>
  </svg>
);

const Monigote = ({ color }: { color: string }) => (
  <svg class="mn-monigote" viewBox="0 0 30 38" aria-hidden="true">
    <path d="M3 36q0-17 12-17t12 17z" fill={color} stroke={O} stroke-width="3" stroke-linejoin="round" />
    <circle cx="15" cy="12" r="9.5" fill="#ffd9b3" stroke={O} stroke-width="3" />
    <path d="M11.500 11v1M18.500 11v1M12 16q3 2.500 6 0" fill="none" stroke={O} stroke-width="2" stroke-linecap="round" />
  </svg>
);

/* La regla sin letras: uno solo cobra; tres juntos, no. */
const Regla = () => (
  <div class="mn-regla" aria-hidden="true">
    {[1, 3].map((n) => (
      <div key={n} class={n === 1 ? 'mn-si' : 'mn-no'}>
        <span>{Array.from({ length: n }, (_, i) => <Monigote key={i} color="#8b4fd0" />)}</span>
        <svg viewBox="0 0 30 30">
          <circle cx="15" cy="15" r="13" fill={n === 1 ? '#37a84e' : '#f0476b'} stroke={O} stroke-width="3" />
          <path d={n === 1 ? 'M8 15l5 5 9-10' : 'M10 10l10 10M20 10L10 20'} fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
      </div>
    ))}
  </div>
);

/* ---------- Móvil ---------- */

const etiqueta = (p: Puerta, valor: number) => `Puerta ${NOMBRES[p]}, ${estrellas(valor)}`;

function Puertas({ valores, quieto, elegida, largo, alElegir }: { valores: number[]; quieto: boolean; elegida?: Puerta; largo?: number; alElegir(p: Puerta): void }) {
  return (
    <div class="mn-puertas">
      {PUERTAS.map((p) => (
        <button type="button" key={p} class={p === elegida ? 'mn-mia' : ''} aria-label={etiqueta(p, valores[p]!)} disabled={quieto} onClick={() => alElegir(p)}>
          <Estrellas n={valores[p]!} />
          <Porton p={p} largo={largo} />
        </button>
      ))}
    </div>
  );
}

/* Una ronda contra tres muñecos. */
function Practica({ ayuda }: { ayuda: boolean }) {
  const nueva = () => {
    const doble = puertaAlAzar(Math.random);
    return { valores: PUERTAS.map((p) => (p === doble ? 2 : 1)), otros: [0, 1, 2].map(() => puertaAlAzar(Math.random)) };
  };
  const [mesa, setMesa] = useState(nueva);
  const [mia, setMia] = useState<Puerta>();
  const dicho = mia !== undefined;
  const r = dicho ? ronda([mia!, ...mesa.otros]) : null;
  const cobro = r && r.cobran[mia!] ? mesa.valores[mia!]! : 0;
  return (
    <div class="mn-movil mn-practica">
      <p class={`mn-que${cobro ? ' mn-bien' : ''}`}>
        {!r ? '¿Cuál tendrá menos?' : cobro ? `¡Cobras ${estrellas(cobro)}!` : r.cobran.some(Boolean) ? 'Había demasiada gente' : '¡Todos juntos! Nadie'}
      </p>
      <Puertas valores={mesa.valores} quieto={dicho} elegida={mia} alElegir={setMia} />
      <div class="mn-bandos">
        {!dicho ? <Regla /> : PUERTAS.map((p) => (
          <div key={p} class={r && r.cobran[p] ? 'mn-cobra' : ''}>
            {mia === p && <Monigote color="#ffcf3f" />}
            {dicho && mesa.otros.filter((o) => o === p).map((_, i) => <Monigote key={i} color="#8b4fd0" />)}
          </div>
        ))}
      </div>
      <div class="mn-botones">
        {dicho
          ? <button type="button" class="mn-listo" onClick={() => { setMesa(nueva()); setMia(undefined); }}>Otra vez</button>
          : ayuda && <button type="button" class="mn-azar" aria-label="Dado" onClick={() => setMia(puertaAlAzar(Math.random))}><Dado /></button>}
      </div>
    </div>
  );
}

interface Marcha { desde: number; v: Puerta[]; fin: boolean }

function Jugando({ reto, ayuda, partida, alTerminar, alMarcar, conexion }: PropsMovil<Reto, Jugada>) {
  const [memoria] = useState(() => recordado<Marcha>(partida, () => ({ desde: Date.now(), v: [], fin: false })));
  const [, setTic] = useState(0);
  const [avisado] = useState(() => ({ si: false }));
  const { desde, v, fin } = memoria.valor;
  const pasado = Date.now() - desde;
  const poner = (v: Puerta[], fin = false) => {
    memoria.cambiar({ desde, v, fin });
    setTic((t) => t + 1);
  };

  useEffect(() => {
    if (memoria.valor.fin) {
      if (!avisado.si) {
        avisado.si = true;
        alTerminar(memoria.valor.v.length ? memoria.valor.v : null);
      }
      return;
    }
    /* Agotado el tiempo, lo que falte va al azar, y se guarda. */
    const mira = () => {
      if (Date.now() - desde >= ELIGE_MS) poner(completa(memoria.valor.v, Math.random) ?? [], true);
      else setTic((t) => t + 1);
    };
    const t = window.setTimeout(mira, Math.max(0, Math.min((ELIGE_MS - (Date.now() - desde)) % 1000 || 1000, ELIGE_MS - (Date.now() - desde))));
    return () => clearTimeout(t);
  });
  useEffect(() => alMarcar(fin ? 'Listo' : `${v.length} de ${RONDAS}`), [v.length, fin, conexion]);

  const pon = (p: Puerta) => { if (!fin && v.length < RONDAS) poner(v.concat(p)); };
  const lleno = v.length >= RONDAS;
  const i = Math.min(v.length, RONDAS - 1);
  const quedan = Math.max(0, Math.ceil((ELIGE_MS - pasado) / 1000));
  return (
    <div class={`mn-movil${fin ? ' mn-fin' : ''}`}>
      <p class="mn-que">
        <span>{fin ? (v.length ? '¡Hecho!' : 'Se acabó el tiempo') : lleno ? '¿Todo bien?' : `Ronda ${i + 1}: ¿cuál?`}</span>
        {!fin && <b class={quedan <= 5 ? 'mn-prisa' : ''}>{quedan}</b>}
      </p>
      <ol class="mn-rondas">
        {reto.valores.map((valores, k) => (
          <li key={k} class={`${v[k] !== undefined ? `mn-puesta mn-c${v[k]}` : ''}${k === v.length && !fin ? ' mn-ahora' : ''}`}>
            {v[k] !== undefined ? <Signo p={v[k]!} /> : <small>{k + 1}</small>}
            {/* Si las tres valen 2, la ronda vale doble. */}
            {valores.every((x) => x === 2) && <em>×2</em>}
          </li>
        ))}
      </ol>
      {/* En los móviles altos, puertas más largas. */}
      <Puertas valores={reto.valores[i]!} quieto={fin || lleno} largo={window.innerHeight > 640 ? 40 : 0} alElegir={pon} />
      <Regla />
      <p class="mn-nota">{fin ? 'Mira la pantalla' : 'Cobra la de menos gente'}</p>
      <div class="mn-botones">
        {!fin && (
          <>
            <button type="button" class="mn-borrar" disabled={!v.length} onClick={() => poner(v.slice(0, -1))}>Borrar</button>
            {ayuda && <button type="button" class="mn-azar" aria-label="Dado" disabled={lleno} onClick={() => pon(puertaAlAzar(Math.random))}><Dado /></button>}
            <button type="button" class="mn-listo" disabled={!lleno} onClick={() => poner(v, true)}>¡Listo!</button>
          </>
        )}
      </div>
    </div>
  );
}

function Movil(p: PropsMovil<Reto, Jugada>) {
  return p.practica ? <Practica ayuda={p.ayuda} /> : <Jugando {...p} />;
}

/* ---------- Pantalla y demostración ---------- */

function Pantalla(_: PropsPantalla<Reto>) {
  return (
    <div class="mn-pantalla">
      {PUERTAS.map((p) => (
        <div class="mn-tiembla" key={p}>
          <Porton p={p} />
          <b>?</b>
        </div>
      ))}
    </div>
  );
}

/* Dos van a una puerta y uno a otra: ese cobra. Todo en CSS. */
function Demo(_: PropsPantalla<Reto>) {
  return (
    <div class="mn-demo" aria-hidden="true">
      {PUERTAS.map((p) => <div class={`mn-d-puerta mn-d-p${p}`} key={p}><Porton p={p} /></div>)}
      {['#8b4fd0', '#f0476b', '#ffcf3f'].map((c, k) => <div class={`mn-d-quien mn-d-q${k}`} key={c}><Monigote color={c} /></div>)}
      <div class="mn-d-premio"><Estrella /></div>
      <b class="mn-d-dos">2</b>
      <b class="mn-d-uno">1</b>
    </div>
  );
}

/* ---------- Revelado ---------- */

interface Quien { id: string; jugada: Jugada; nombre: string; imagen: string }
type Fase = 'entra' | 'anda' | 'cuenta' | 'abre' | 'final';

const saltando = (imagen: string) => imagen.replace(/\/p-([a-z]+\.webp)/, '/s-$1');

/* El escenario mide 132 × 100 (en vmin). Cada puerta tiene su columna y su alfombra. */
const CENTROS = [23, 66, 109];
/* `img`: cuánto se sale el dibujo de su sitio, que tiene aire a los lados. */
const tamanos = (n: number) => (n > 8 ? { w: 9.8, img: 1.15, fin: 1.05 }
  : n > 4 ? { w: 14, img: 1.4, fin: 1 }
    : { w: 18, img: 1.5, fin: 1.05 });

/* Cómo se colocan los `m` de una puerta: en cuántas columnas y, si no caben, cuánto encogen (`s`). */
function reparto(m: number, n: number) {
  if (n > 8) return { cols: 4, s: 1, paso: 10.2, fila: 10.8 };
  if (m <= 2) return { cols: 2, s: 1, paso: n > 4 ? 18 : 19, fila: 0 };
  if (n <= 4) return m === 3 ? { cols: 3, s: 0.7, paso: 13.8, fila: 0 } : { cols: 2, s: 0.57, paso: 15, fila: 19 };
  if (m <= 4) return { cols: 2, s: 0.78, paso: 16, fila: 18.5 };
  return m <= 6 ? { cols: 3, s: 0.72, paso: 13.8, fila: 18 } : { cols: 4, s: 0.68, paso: 10.4, fila: 17 };
}

/* Dónde se pone quien hace el número `k` de los `m` de una puerta. */
function enPuerta(p: number, k: number, m: number, n: number) {
  const t = tamanos(n);
  const r = reparto(m, n);
  const fila = Math.floor(k / r.cols);
  const enFila = Math.min(r.cols, m - fila * r.cols);
  /* Al encoger desde el centro, se sube lo que baja la cabeza. */
  const sube = ((t.w * t.img * 1.21 + 2.4) * (1 - r.s)) / 2;
  return { x: CENTROS[p]! + ((k % r.cols) - (enFila - 1) / 2) * r.paso - t.w / 2, y: 61 + fila * r.fila - sube, s: r.s };
}

/* Todos en una fila, al pie. */
function enFila(k: number, n: number, fin: boolean) {
  const t = tamanos(n);
  const paso = Math.min(132 / n, 20);
  return { x: 66 + (k - (n - 1) / 2) * paso - t.w / 2, y: n > 8 ? 68 : n > 4 ? 66 : 63, s: fin ? t.fin : 1 };
}

function titular(r: Ronda) {
  const buenas = PUERTAS.filter((p) => r.cobran[p]);
  if (!buenas.length) return '¡Todos juntos! Nadie cobra';
  if (buenas.length === 1) return `¡Menos gente en la ${NOMBRES[buenas[0]!]}!`;
  return buenas.length === r.gente.filter((n) => n > 0).length ? '¡Empate! Cobran todas' : `¡Cobran la ${NOMBRES[buenas[0]!]} y la ${NOMBRES[buenas[1]!]}!`;
}

function ganadores(gente: Quien[], total: number[]) {
  const mejor = Math.max(0, ...total);
  const g = mejor ? gente.filter((_, k) => total[k] === mejor) : [];
  return {
    mejor,
    texto: !g.length ? 'Nadie puntúa' : g.length === 1 ? `¡Gana ${g[0]!.nombre}!` : g.length === 2 ? `¡Ganan ${g[0]!.nombre} y ${g[1]!.nombre}!` : `¡Empatan ${g.length}!`,
  };
}

function RevelaTodos({ reto, jugadas }: { reto: Reto; jugadas: Quien[] }) {
  const [rondas] = useState(() => rondasDe(jugadas, reto));
  const [paso, setPaso] = useState<{ i: number; fase: Fase }>({ i: 0, fase: 'entra' });

  useEffect(() => {
    const esperas: number[] = [];
    const luego = (ms: number, hacer: () => void) => esperas.push(window.setTimeout(hacer, ms));
    rondas.forEach((r, i) => {
      const empieza = ENTRA_MS + i * RONDA_MS;
      luego(empieza, () => { setPaso({ i, fase: 'anda' }); sonar('cuenta', { tono: 0.8 + i * 0.1 }); });
      luego(empieza + CUENTA_MS, () => setPaso({ i, fase: 'cuenta' }));
      luego(empieza + ABRE_MS, () => { setPaso({ i, fase: 'abre' }); sonar(r.cobran.some(Boolean) ? 'gana' : 'pierde'); });
    });
    luego(ENTRA_MS + RONDAS * RONDA_MS, () => { setPaso({ i: RONDAS - 1, fase: 'final' }); sonar('copa'); });
    return () => esperas.forEach(clearTimeout);
  }, []);

  const { i, fase } = paso;
  const n = jugadas.length;
  const r = rondas[i]!;
  const abierto = fase === 'abre';
  const fin = fase === 'final';
  const total = rondas[RONDAS - 1]!.llevan;
  /* Lo que llevan en este momento. */
  const llevan = fin || abierto ? r.llevan : i ? rondas[i - 1]!.llevan : jugadas.map(() => 0);
  const { mejor, texto: ganan } = ganadores(jugadas, total);
  const orden = jugadas.map((_, k) => k).sort((a, b) => total[b]! - total[a]!);
  const enLinea = fase === 'entra' || fin;
  const texto = fase === 'entra' ? '¡Se abren las puertas!' : fin ? ganan : abierto ? titular(r) : '¿Dónde hay menos gente?';
  const puestos = [0, 0, 0];
  const t = tamanos(n);

  return (
    <div class={`mn-rev mn-${fase}${n > 8 ? ' mn-muchos' : n > 4 ? '' : ' mn-pocos'}`}>
      <Feria />
      <div class="mn-escenario">
        <p class={`mn-rotulo${texto.length > 27 ? ' mn-largo' : ''}`} key={`${i}${abierto}${fin}`}>{texto}</p>
        <ol class="mn-pasos">
          {reto.valores.map((_, k) => <li key={k} class={fin || k < i || (k === i && abierto) ? 'mn-visto' : k === i && fase !== 'entra' ? 'mn-toca' : ''}>{k + 1}</li>)}
        </ol>

        {PUERTAS.map((p) => {
          const hay = !enLinea && r.gente[p]! > 0;
          const cobra = abierto && r.cobran[p];
          const echa = abierto && hay && !r.cobran[p];
          return (
            <div class={`mn-col mn-col${p}${cobra ? ' mn-cobra' : ''}${echa ? ' mn-echa' : ''}${hay && abierto ? ' mn-abierta' : ''}`} key={p}>
              <i class="mn-alfombra" />
              <div class="mn-vale" key={`v${i}`}><Estrellas n={reto.valores[i]![p]!} /></div>
              <div class="mn-marco"><Porton p={p} /></div>
              {echa && <div class="mn-cabra" key={`c${i}`}><Cabra /></div>}
              {hay && fase !== 'anda' && <b class="mn-cuantos" key={`n${i}`}><Monigote color={CREMA} />{r.gente[p]}</b>}
              {cobra && (
                <div class="mn-lluvia" key={`l${i}`}>{[0, 1, 2, 3, 4, 5, 6, 7].map((k) => <i key={k}><Estrella /></i>)}</div>
              )}
            </div>
          );
        })}

        {jugadas.map((j, k) => {
          const p = j.jugada[i]!;
          const sitio = enLinea ? enFila(fin ? orden.indexOf(k) : k, n, fin) : enPuerta(p, puestos[p]!++, r.gente[p]!, n);
          const gana = fin ? !!mejor && total[k] === mejor : abierto && r.gana[k]! > 0;
          const pierde = fin ? !gana : abierto && !gana;
          return (
            <div class={`mn-quien${gana ? ' mn-gana' : ''}${pierde ? ' mn-pierde' : ''}`} key={j.id} style={{ width: `${t.w}vmin`, transform: `translate(${sitio.x}vmin, ${sitio.y}vmin) scale(${sitio.s})` }}>
              <div class="mn-cuerpo">
                <img src={gana ? saltando(j.imagen) : j.imagen} alt="" style={{ width: `${t.w * t.img}vmin`, height: `${t.w * t.img * 1.21}vmin`, marginLeft: `${(t.w * (1 - t.img)) / 2}vmin` }} />
                <span>{j.nombre}</span>
              </div>
              <b class="mn-llevan" key={llevan[k]} style={fin ? undefined : { top: `${t.w * t.img * 1.21 - 4.4}vmin` }}><Estrella />{llevan[k]}</b>
              {abierto && gana && <em class="mn-mas" key={`m${i}`}>+{r.gana[k]}</em>}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export { menos };
export const juego: Juego<Reto, Jugada> = { ...menos, sinTerminar: 'No ha elegido', Movil, Pantalla, Demo, RevelaTodos, revelaTodosMs: REVELA_MS };
