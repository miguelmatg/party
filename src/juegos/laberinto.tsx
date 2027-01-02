import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { laberinto as puro, trazado, centro, mover, avance, cadaBandera, segundos, TIEMPO, type Estado, type Jugada, type Reto, type Trazado } from './laberinto-reglas.ts';
import { recordado } from './guardado.ts';
import type { Juego, PropsMovil, PropsPantalla } from './tipos.ts';
import './laberinto.css';

export { puro as laberinto };

const TINTA = '#17324d';
/* Lo que asoma el seto del borde, en casillas. */
const M = 0.1;

/* Un queso redondo; cada golpe le quita un mordisco. */
const MORDISCOS = [[17, -8], [-16, -11], [4, 19], [-15, 13]];
function Queso({ mordiscos = 0 }: { mordiscos?: number }) {
  return (
    <svg viewBox="-20 -20 40 40" aria-hidden="true">
      <defs><clipPath id="la-redondo"><circle r="18" /></clipPath></defs>
      <circle r="16" fill="#ffcf3f" stroke={TINTA} stroke-width="3" />
      <path d="M-14 3a14 14 0 0 0 28 0c-6 8-22 8-28 0z" fill="#e8a317" />
      <path d="M-10-7q5-7 13-6" fill="none" stroke="#fff8e6" stroke-width="3" stroke-linecap="round" />
      <g fill="#d98c0b" stroke={TINTA} stroke-width="1.2"><circle cx="-6" cy="0" r="3.4" /><circle cx="6" cy="-4" r="2.4" /><circle cx="4" cy="7" r="3" /></g>
      <g clip-path="url(#la-redondo)" fill="#f6e3ae" stroke={TINTA} stroke-width="2.4">
        {MORDISCOS.slice(0, mordiscos).map(([x, y]) => (
          <g key={`${x}`}><circle cx={x} cy={y} r="7" /></g>
        ))}
      </g>
    </svg>
  );
}

/* El ratón, de frente. `come`: con servilleta y el queso en las manos. */
function Raton({ come, triste }: { come?: boolean; triste?: boolean }) {
  return (
    <g stroke={TINTA} stroke-width="3" stroke-linejoin="round" stroke-linecap="round">
      <path d="M20 22c16 4 22-8 12-14" fill="none" stroke-width="6" />
      <path d="M20 22c16 4 22-8 12-14" fill="none" stroke="#f6a8b8" />
      <ellipse cx="0" cy="17" rx="19" ry="17" fill="#aab6c8" />
      <g fill="#aab6c8"><circle cx="-18" cy="-20" r="13" /><circle cx="18" cy="-20" r="13" /></g>
      <g fill="#f6a8b8" stroke="none"><circle cx="-18" cy="-20" r="7" /><circle cx="18" cy="-20" r="7" /></g>
      <path d="M0-25c15 0 22 13 22 21C22 8 12 12 0 12S-22 8-22-4c0-8 7-21 22-21z" fill="#c3cddb" />
      {come
        ? <path d="M-13-9q4-6 8 0M5-9q4-6 8 0" fill="none" />
        : <g fill={TINTA} stroke="none"><circle cx="-9" cy="-9" r="3.6" /><circle cx="9" cy="-9" r="3.6" /><g fill="#fff"><circle cx="-8" cy="-10.5" r="1.3" /><circle cx="10" cy="-10.5" r="1.3" /></g></g>}
      <path d="M-8 1l-18-3M-8 4l-17 4M8 1l18-3M8 4l17 4" fill="none" stroke-width="1.6" />
      <ellipse cx="0" cy="0" rx="5" ry="3.6" fill="#f0476b" stroke-width="2" />
      {triste
        ? <path d="M-6 10q6-5 12 0" fill="none" stroke-width="2.4" />
        : <path d="M-5 5q5 5 10 0" fill="#fff" stroke-width="2" />}
      {come && (
        <>
          <path d="M-17 9h34L0 36z" fill="#fff" />
          <path d="M-9 13l4 4-4 4-4-4zM8 13l4 4-4 4-4-4zM0 22l4 4-4 4-4-4z" fill="#d3313f" stroke="none" />
          <g transform="translate(0 25)">
            <path d="M-14-6a15 15 0 1 0 22-6q-1 6-7 5t-3-7q-8 2-12 8z" fill="#ffcf3f" />
            <g fill="#d98c0b" stroke="none"><circle cx="-5" cy="2" r="3" /><circle cx="6" cy="4" r="2.4" /></g>
          </g>
          <g fill="#c3cddb"><circle cx="-15" cy="24" r="5" /><circle cx="15" cy="24" r="5" /></g>
        </>
      )}
    </g>
  );
}

const linea = (muros: Trazado['muros']) => muros.map(([a, b, c, d]) => `M${a} ${b}L${c} ${d}`).join('');

/* El suelo y los setos; lo que vaya dentro se pinta encima, en casillas. */
function Setos({ t, children }: { t: Trazado; children?: preact.ComponentChildren }) {
  const d = useMemo(() => linea(t.muros), [t]);
  return (
    <svg class="la-setos" viewBox={`${-M} ${-M} ${t.c + 2 * M} ${t.f + 2 * M}`} aria-hidden="true">
      <rect x="0" y="0" width={t.c} height={t.f} fill="#f6e3ae" />
      <path d={Array.from({ length: t.c * t.f }, (_, i) => `M${(i % t.c) + 0.22} ${Math.floor(i / t.c) + 0.3}h.01M${(i % t.c) + 0.74} ${Math.floor(i / t.c) + 0.72}h.01`).join('')}
        stroke="#dcc17c" stroke-width=".07" stroke-linecap="round" />
      <g fill="none" stroke-linecap="round">
        <path d={d} stroke={TINTA} stroke-width=".18" />
        <path d={d} stroke="#3f8f3a" stroke-width=".12" />
        <path d={d} stroke="#7cc95a" stroke-width=".055" stroke-dasharray="0 .17" />
      </g>
      {children}
    </svg>
  );
}

function Bandera({ t, i, puesta }: { t: Trazado; i: number; puesta: boolean }) {
  const p = centro(t, t.camino[i]!);
  return (
    <g transform={`translate(${p.x} ${p.y})`} opacity={puesta ? 1 : 0.45}>
      <path d="M-.1 .24V-.24" stroke={TINTA} stroke-width=".05" stroke-linecap="round" />
      <path d="M-.08-.23L.2-.14-.08-.04z" fill={puesta ? '#f0476b' : '#fff8e6'} stroke={TINTA} stroke-width=".035" stroke-linejoin="round" />
    </g>
  );
}

interface Guardado extends Estado { desde: number; golpes: number; jugada?: Jugada | null }
interface PropsMesa { reto: Reto; ayuda: boolean; partida: string; alTerminar?(j: Jugada | null): void; alMarcar?(t: string): void; conexion?: number; otra?(): void }

/* Cuánto puede medir el tablero de alto: lo que queda bajo la tira, y en la práctica también sobre los botones. */
const altoLibre = (practica: boolean) => Math.max(190, Math.min(404, window.innerHeight - (practica ? 345 : 150)));

function Mesa({ reto, ayuda, partida, alTerminar, alMarcar, conexion, otra }: PropsMesa) {
  const t = useMemo(() => trazado(reto), [reto.c, reto.f, reto.semilla]);
  const [memoria] = useState(() => recordado<Guardado>(partida, () => ({ desde: Date.now(), bandera: 0, lejos: 0, llega: false, golpes: 0 })));
  const [, repinta] = useState(0);
  const [chocado, setChocado] = useState(false);
  const [u, setU] = useState(0);
  const zona = useRef<HTMLDivElement>(null);
  const queso = useRef<HTMLDivElement>(null);
  /* Dónde está el queso y el dedo que lo lleva. */
  const pos = useRef(centro(t, t.camino[memoria.valor.bandera]!));
  const dedo = useRef<{ id: number; x: number; y: number } | null>(null);
  const avisado = useRef(false);
  const g = memoria.valor;
  const fin = g.jugada !== undefined || g.llega;
  const va = avance(t, g);

  const coloca = () => {
    if (queso.current) queso.current.style.transform = `translate3d(${(pos.current.x + M) * u}px, ${(pos.current.y + M) * u}px, 0)`;
  };
  useLayoutEffect(() => {
    const el = zona.current!;
    setU(Math.floor(Math.min(el.offsetWidth, 360) / (t.c + 2 * M) < altoLibre(!!otra) / (t.f + 2 * M)
      ? Math.min(el.offsetWidth, 360) / (t.c + 2 * M)
      : altoLibre(!!otra) / (t.f + 2 * M)));
  }, []);
  useLayoutEffect(coloca);

  const acabar = (jugada: Jugada | null) => {
    if (avisado.current) return;
    avisado.current = true;
    dedo.current = null;
    memoria.cambiar({ ...memoria.valor, jugada });
    alTerminar?.(jugada);
    repinta((n) => n + 1);
  };

  useEffect(() => {
    if (!alTerminar) return;
    /* Recargado tras acabar: se vuelve a mandar lo mismo. */
    if (memoria.valor.jugada !== undefined) { acabar(memoria.valor.jugada); return; }
    /* Con el móvil dormido el temporizador no corre: al volver se reprograma con la hora. */
    let tope = 0;
    const programa = () => {
      clearTimeout(tope);
      tope = window.setTimeout(() => {
        const a = avance(t, memoria.valor);
        acabar(a ? { ms: TIEMPO, avance: a } : null);
      }, Math.max(0, memoria.valor.desde + TIEMPO - Date.now()));
    };
    programa();
    document.addEventListener('visibilitychange', programa);
    window.addEventListener('pageshow', programa);
    return () => {
      clearTimeout(tope);
      document.removeEventListener('visibilitychange', programa);
      window.removeEventListener('pageshow', programa);
    };
  }, [conexion]);

  useEffect(() => alMarcar?.(`${va} %`), [va, conexion]);

  /* `toca` lee lo de este repintado; los oyentes se ponen una sola vez. */
  const gesto = useRef<(x: number, y: number) => void>(() => {});
  gesto.current = (x, y) => {
    const d = dedo.current!;
    const dx = (x - d.x) / u, dy = (y - d.y) / u;
    d.x = x;
    d.y = y;
    const antes = memoria.valor;
    const ms = Date.now() - antes.desde;
    if (!u || antes.llega || antes.jugada !== undefined || (!otra && ms >= TIEMPO)) return;
    const r = mover(t, ayuda, antes, pos.current, dx, dy);
    pos.current = r.p;
    coloca();
    const golpes = antes.golpes + (r.choca ? 1 : 0);
    const cambia = r.choca || r.e.bandera !== antes.bandera || r.e.lejos !== antes.lejos || r.e.llega;
    if (!cambia) return;
    memoria.cambiar({ ...antes, ...r.e, golpes });
    if (r.choca) dedo.current = null;
    setChocado(r.choca);
    if (r.e.llega && !otra) acabar({ ms: Math.max(0, Math.round(ms)), avance: 100 });
    else repinta((n) => n + 1);
  };

  useEffect(() => {
    const el = zona.current!;
    const apoya = (id: number, x: number, y: number) => {
      if (dedo.current) return;
      dedo.current = { id, x, y };
      setChocado(false);
    };
    const sigue = (id: number, x: number, y: number) => { if (dedo.current?.id === id) gesto.current(x, y); };
    const suelta = (id: number) => { if (dedo.current?.id === id) dedo.current = null; };
    const boton = (e: Event) => !!(e.target as Element).closest('button');
    const frena = (e: Event) => { if (!boton(e)) e.preventDefault(); };
    const oyentes: [string, (e: any) => void][] = 'PointerEvent' in window
      ? [
        ['touchstart', frena], ['touchmove', frena],
        ['pointerdown', (e: PointerEvent) => {
          if (boton(e)) return;
          apoya(e.pointerId, e.clientX, e.clientY);
          try { el.setPointerCapture(e.pointerId); } catch { /* puntero que ya no está */ }
        }],
        ['pointermove', (e: PointerEvent) => sigue(e.pointerId, e.clientX, e.clientY)],
        ['pointerup', (e: PointerEvent) => suelta(e.pointerId)],
        ['pointercancel', (e: PointerEvent) => suelta(e.pointerId)],
      ]
      /* iOS 12 no tiene PointerEvent. */
      : ['touchstart', 'touchmove', 'touchend', 'touchcancel'].map((tipo) => [tipo, (e: TouchEvent) => {
        frena(e);
        for (let i = 0; i < e.changedTouches.length; i++) {
          const c = e.changedTouches[i]!;
          if (tipo === 'touchstart') { if (!boton(e)) apoya(c.identifier, c.clientX, c.clientY); } else if (tipo === 'touchmove') sigue(c.identifier, c.clientX, c.clientY);
          else suelta(c.identifier);
        }
      }]);
    oyentes.forEach(([tipo, f]) => el.addEventListener(tipo, f, { passive: false }));
    return () => oyentes.forEach(([tipo, f]) => el.removeEventListener(tipo, f));
  }, []);

  const meta = centro(t, t.camino[t.camino.length - 1]!);
  const cada = cadaBandera(ayuda);
  const [transcurrido] = useState(() => Date.now() - g.desde);
  const nota = fin ? '' : chocado ? '¡Al seto! Apoya otra vez' : 'Arrastra el dedo donde quieras';

  return (
    <div class={`la-movil${otra ? ' la-practica' : ''}`} ref={zona}>
      {!otra && (
        <div class="la-tiempo" aria-hidden="true">
          {!fin && <i style={{ animationDuration: `${TIEMPO}ms`, animationDelay: `-${transcurrido}ms` }} />}
        </div>
      )}
      <div class="la-mesa" data-camino={t.camino.map((i) => `${i % t.c},${Math.floor(i / t.c)}`).join(' ')} data-bandera={g.bandera}
        style={{ width: `${u * (t.c + 2 * M)}px`, height: `${u * (t.f + 2 * M)}px` }}>
        <Setos t={t}>
          {ayuda && t.camino.slice(1, -1).map((i) => {
            const p = centro(t, i);
            return <path key={i} d={`M${p.x - 0.06} ${p.y + 0.02}l.07-.07.06.08-.07.05z`} fill="#c98a3a" stroke={TINTA} stroke-width=".02" stroke-linejoin="round" />;
          })}
          {!ayuda && t.camino.map((_, i) => i > 0 && i % cada === 0 && i < t.camino.length - 1 && i !== g.bandera && <Bandera key={i} t={t} i={i} puesta={i < g.bandera} />)}
          {g.bandera > 0 && <Bandera t={t} i={g.bandera} puesta />}
          {!fin && <g transform={`translate(${meta.x} ${meta.y + 0.03}) scale(.0098)`}><Raton /></g>}
        </Setos>
        {!fin && (
          <div class="la-queso" ref={queso}>
            <div key={g.golpes} class={chocado ? 'la-golpe' : ''} style={{ width: `${u * 0.44}px`, height: `${u * 0.44}px`, margin: `${-u * 0.22}px 0 0 ${-u * 0.22}px` }}>
              <Queso mordiscos={Math.min(g.golpes, MORDISCOS.length)} />
            </div>
          </div>
        )}
        {fin && (
          <div class="la-final">
            <svg viewBox="-40 -38 80 82" aria-hidden="true"><Raton come={g.llega} triste={!g.llega} /></svg>
            <p>{g.llega ? `¡${segundos(g.jugada ? g.jugada.ms : Date.now() - g.desde)} segundos!` : va ? `Se queda al ${va} %` : 'Se acabó el tiempo'}</p>
          </div>
        )}
      </div>
      {otra && fin
        ? <button type="button" class="la-otra" onClick={otra}>Otra vez</button>
        : <p class="la-nota">{nota}</p>}
    </div>
  );
}

/* En la práctica el laberinto es pequeño y otro cada vez: el del reto no se enseña. */
const chico = (n: number) => ({ n, reto: { c: 3, f: 4, semilla: Math.floor(Math.random() * 1e9) } });

function Movil({ reto, ayuda, practica, partida, alTerminar, alMarcar, conexion }: PropsMovil<Reto, Jugada>) {
  const [intento, setIntento] = useState(() => chico(0));
  if (!practica) return <Mesa reto={reto} ayuda={ayuda} partida={partida} alTerminar={alTerminar} alMarcar={alMarcar} conexion={conexion} />;
  return <Mesa key={intento.n} reto={intento.reto} ayuda={ayuda} partida="" otra={() => setIntento(chico(intento.n + 1))} />;
}

/* En la tele, otro laberinto distinto: no da pistas. El ratón espera fuera. */
function Pantalla({ reto }: PropsPantalla<Reto>) {
  const t = useMemo(() => trazado({ ...reto, semilla: reto.semilla + 1 }), [reto.semilla]);
  const inicio = centro(t, t.camino[0]!);
  return (
    <div class="la-pantalla">
      <div class="la-plaza" style={{ width: `${(44 * (t.c + 2 * M)) / (t.f + 2 * M)}vmin` }}>
        <Setos t={t} />
        <div class="la-muestra" style={{ left: `${(100 * (inicio.x + M)) / (t.c + 2 * M)}%`, top: `${(100 * (inicio.y + M)) / (t.f + 2 * M)}%` }}><Queso /></div>
      </div>
      <div class="la-espera">
        <svg viewBox="-40 -38 80 82" aria-hidden="true"><Raton /></svg>
        <p>¡Quiero queso!</p>
      </div>
    </div>
  );
}

/* Enseña qué hacer: el dedo arrastra, roza el seto, el queso vuelve y al final llega. Todo en CSS. */
const DEMO: Trazado = {
  c: 3, f: 2, camino: [3, 0, 1, 4, 5],
  muros: [[0, 0, 3, 0], [0, 2, 3, 2], [0, 0, 0, 2], [3, 0, 3, 2], [1, 1, 1, 2], [2, 0, 2, 1]],
};
function Demo() {
  return (
    <div class="la-demo" aria-hidden="true">
      <div class="la-patio">
        <Setos t={DEMO}><g transform="translate(2.5 1.53) scale(.0098)"><Raton /></g></Setos>
        <div class="la-viaja"><Queso /></div>
        <div class="la-dedo">
          <svg viewBox="0 0 60 80"><path d="M20 78C8 62 2 50 6 45s10 1 14 7V10c0-9 13-9 13 0v24c3-5 11-4 12 2 4-3 10-1 10 5v20c0 9-4 13-6 17z" fill="#ffd9b3" stroke={TINTA} stroke-width="4" stroke-linejoin="round" /></svg>
        </div>
        <b class="la-ay">¡Ay!</b>
      </div>
    </div>
  );
}

export const juego: Juego<Reto, Jugada> = { ...puro, sinTerminar: 'Ni se ha movido', Movil, Pantalla, Demo };
