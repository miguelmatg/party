import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { CORTE_MS, PAUSA_MS, alDia, corte, deprueba, mitad, porciento, type Jugada, type Marcha, type Reto } from './mitad-reglas.ts';
import { FORMAS, area, centro, colocada, cuerdas, lado, recortar, type Linea, type Punto } from './mitad-formas.ts';
import { recordado } from './guardado.ts';
import type { Juego, PropsMovil, PropsPantalla } from './tipos.ts';
import './mitad.css';

const O = '#17324d';
/* Lo que se aparta cada trozo, sobre 100. */
const SEPARA = 5;
let dibujos = 0;

const puntos = (p: Punto[]) => p.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(' ');
const dentroDe = (v: number, de: number, a: number) => Math.max(de, Math.min(a, v));

interface PropsCosa {
  n: number; giro: number;
  /** Cortada por aquí: salen los dos trozos. */
  linea?: Linea | null;
  /** Los trozos se apartan y dicen cuánto son. */
  resultado?: boolean;
  punto?: boolean;
}

/* La cosa, entera o en sus dos trozos; cada trozo es un dibujo aparte para moverlo. */
function Cosa({ n, giro, linea, resultado, punto }: PropsCosa) {
  const caja = useRef<HTMLDivElement>(null);
  const [id] = useState(() => `mm${++dibujos}`);
  const f = FORMAS[n]!;
  const { poli, transform } = useMemo(() => colocada(n, giro), [n, giro]);

  let normal: Punto = [0, 0];
  let etiquetas: { en: Punto; texto: string }[] = [];
  if (linea) {
    const [ax, ay, bx, by] = linea, largo = Math.hypot(bx - ax, by - ay);
    normal = [(ay - by) / largo, (bx - ax) / largo];
    const trozos = [recortar(poli, linea, 1), recortar(poli, linea, -1)];
    const areas = trozos.map((t) => Math.abs(area(t)));
    const menor = Math.round((Math.min(areas[0]!, areas[1]!) / (areas[0]! + areas[1]!)) * 1000) / 10;
    const centros = trozos.map(centro);
    /* Los carteles, al menos a 24 uno de otro. */
    const falta = Math.max(0, 24 - (lado(linea, centros[0]!) - lado(linea, centros[1]!))) / 2;
    etiquetas = centros.map(([x, y], i) => {
      const s = i ? -falta : falta;
      return {
        en: [dentroDe(x + normal[0] * s, 12, 88), dentroDe(y + normal[1] * s, 8, 92)],
        texto: porciento(areas[i]! <= areas[1 - i]! ? menor : 100 - menor),
      };
    });
  }

  useEffect(() => {
    const el = caja.current;
    if (!el || !linea || !resultado) return;
    const px = (SEPARA * el.offsetWidth) / 100;
    Array.from(el.children).forEach((trozo, i) => {
      const s = i ? -px : px;
      (trozo as Element).animate([{ transform: 'translate(0px, 0px)' }, { transform: `translate(${normal[0] * s}px, ${normal[1] * s}px)` }],
        { duration: 380, easing: 'cubic-bezier(.3, 1.5, .5, 1)', fill: 'forwards' });
    });
  }, [linea, resultado]);

  const dibujo = (signo: 0 | 1 | -1) => {
    const m = `${id}${signo < 0 ? 'b' : 'a'}`;
    let mitadDe: string | undefined, cara: [Punto, Punto][] = [];
    if (linea && signo) {
      const [ax, ay, bx, by] = linea, k = 300 / Math.hypot(bx - ax, by - ay);
      const p: Punto = [ax - (bx - ax) * k, ay - (by - ay) * k], q: Punto = [bx + (bx - ax) * k, by + (by - ay) * k];
      const h: Punto = [normal[0] * 300 * signo, normal[1] * 300 * signo];
      mitadDe = puntos([p, q, [q[0] + h[0], q[1] + h[1]], [p[0] + h[0], p[1] + h[1]]]);
      cara = cuerdas(poli, linea);
    }
    const etiqueta = resultado && signo ? etiquetas[signo > 0 ? 0 : 1] : undefined;
    return (
      <svg viewBox="0 0 100 100" key={signo}>
        <defs>
          <clipPath id={`${m}f`}><polygon points={puntos(poli)} /></clipPath>
          {mitadDe && <clipPath id={`${m}m`}><polygon points={mitadDe} /></clipPath>}
          <radialGradient id={`${m}v`} gradientUnits="userSpaceOnUse" cx="36" cy="30" r="68">
            <stop offset="0" stop-color="#fff" stop-opacity=".55" />
            <stop offset=".45" stop-color="#fff" stop-opacity="0" />
            <stop offset="1" stop-color="#5a1c00" stop-opacity=".3" />
          </radialGradient>
        </defs>
        <g clip-path={mitadDe ? `url(#${m}m)` : undefined}>
          <polygon points={puntos(poli)} transform="translate(1.6 3.4)" fill="#3b1d06" opacity=".32" />
          <g clip-path={`url(#${m}f)`}>
            <rect width="100" height="100" fill={f.color} />
            <g transform={transform} dangerouslySetInnerHTML={{ __html: f.detalle }} />
            <rect width="100" height="100" fill={`url(#${m}v)`} />
          </g>
          <polygon points={puntos(poli)} fill="none" stroke={O} stroke-width="1.8" stroke-linejoin="round" />
        </g>
        {cara.map(([a, b], i) => (
          <g key={i} stroke-linecap="round">
            <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={O} stroke-width="4.4" />
            <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={f.dentro} stroke-width="2.2" />
          </g>
        ))}
        {etiqueta && (
          <g transform={`translate(${etiqueta.en[0]} ${etiqueta.en[1]})`}>
            <rect x="-12.5" y="-6.5" width="25" height="13" rx="6.5" fill="#fff8e6" stroke={O} stroke-width="1.4" />
            <text y="3.3" text-anchor="middle" font-size="9" font-family="'Titan One', sans-serif" fill={O}>{etiqueta.texto}</text>
          </g>
        )}
      </svg>
    );
  };

  const c = punto ? centro(poli) : null;
  return (
    <div class="mm-cosa" ref={caja}>
      {linea ? [dibujo(1), dibujo(-1)] : dibujo(0)}
      {c && !linea && (
        <svg viewBox="0 0 100 100">
          <circle cx={c[0]} cy={c[1]} r="4" fill="#fff" stroke={O} stroke-width="1.4" />
          <circle cx={c[0]} cy={c[1]} r="1.8" fill="#2f6fed" />
        </svg>
      )}
    </div>
  );
}

interface Dedo { clientX: number; clientY: number }

const comentario = (p: number) => (p >= 49.5 ? '¡Clavado!' : p >= 47 ? '¡Muy bien!' : p >= 40 ? 'No está mal' : '¡Uy!');

/* La barra del tiempo de un corte, que mengua sola. */
function Barra({ desde }: { desde: number }) {
  const retraso = useMemo(() => (desde - Date.now()) / 1000, [desde]);
  return <div class="mm-barra"><i key={desde} style={{ animationDuration: `${CORTE_MS / 1000}s`, animationDelay: `${retraso}s` }} /></div>;
}

function Movil({ reto, ayuda, practica, partida, alTerminar }: PropsMovil<Reto, Jugada>) {
  const [memoria] = useState(() => {
    const r = recordado<Marcha>(partida, () => ({ cortes: [], desde: Date.now() }));
    if (!practica) r.cambiar(alDia(r.valor, Date.now()));
    return r;
  });
  const [m, setM] = useState<Marcha>(memoria.valor);
  const [tic, setTic] = useState(0);
  const [fallo, setFallo] = useState(false);
  const tabla = useRef<HTMLDivElement>(null);
  const largo = useRef<HTMLElement>(null);
  const trazo = useRef<HTMLElement>(null);
  /* El dedo que está trazando: desde dónde (sobre 100) y en qué corte empezó. */
  const dedo = useRef<{ id: number; x: number; y: number; n: number; hasta: [number, number] } | null>(null);
  const avisado = useRef(false);
  /* La práctica no enseña las cosas con las que luego se juega. */
  const [cosas, setCosas] = useState(() => (practica ? deprueba(reto, Math.random) : reto));

  const pausa = m.cortes.length > 0 && Date.now() < m.desde;
  const fin = !pausa && m.cortes.length === 3;
  const i = pausa || fin ? m.cortes.length - 1 : m.cortes.length;
  const hecho = pausa || fin ? m.cortes[i] : undefined;
  const n = cosas.formas[i]!, giro = cosas.giros[i]!;
  const { poli } = useMemo(() => colocada(n, giro), [n, giro]);

  const poner = (nueva: Marcha) => {
    memoria.cambiar(nueva);
    setM(nueva);
  };
  const soltar = () => {
    dedo.current = null;
    largo.current!.style.opacity = trazo.current!.style.opacity = '0';
  };
  /* Gasta el corte con el trazo que va, si vale. */
  const cortar = (ahora: number): boolean => {
    const d = dedo.current;
    if (!d || d.n !== m.cortes.length) return false;
    const l = [d.x, d.y, ...d.hasta].map((v) => Math.round(v * 100) / 100) as Linea;
    const p = corte(poli, l);
    if (p === null) setFallo(Math.hypot(l[2] - l[0], l[3] - l[1]) > 4);
    else poner({ cortes: [...m.cortes, { p, linea: l }], desde: ahora + PAUSA_MS });
    return p !== null;
  };

  useEffect(() => {
    soltar();
    setFallo(false);
  }, [m]);
  useEffect(() => {
    const ahora = Date.now();
    const luego = (f: () => void, ms: number) => {
      const t = window.setTimeout(f, ms + 20);
      return () => clearTimeout(t);
    };
    if (ahora < m.desde) return luego(() => setTic(tic + 1), m.desde - ahora);
    if (m.cortes.length === 3) {
      if (practica) {
        setCosas(deprueba(reto, Math.random));
        poner({ cortes: [], desde: ahora });
      }
      else if (!avisado.current) {
        avisado.current = true;
        alTerminar(m.cortes.map((c) => c.p));
      }
      return;
    }
    if (practica) return;
    /* Se acaba el tiempo: si el dedo está a medio trazo, se corta por donde va. */
    return luego(() => {
      if (!cortar(Date.now())) poner(alDia(m, Date.now()));
      setTic(tic + 1);
    }, m.desde + CORTE_MS - ahora);
  }, [m, tic]);

  /* Del dedo a las medidas del dibujo. */
  const donde = (e: Dedo) => {
    const r = tabla.current!.firstElementChild!.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100, k: r.width / 100 };
  };
  const baja = (id: number, e: Dedo) => {
    if (dedo.current || pausa || fin) return;
    const p = donde(e);
    dedo.current = { id, x: p.x, y: p.y, n: m.cortes.length, hasta: [p.x, p.y] };
    setFallo(false);
  };
  const mueve = (id: number, e: Dedo) => {
    const d = dedo.current;
    if (!d || d.id !== id) return;
    const p = donde(e), dx = (p.x - d.x) * p.k, dy = (p.y - d.y) * p.k;
    d.hasta = [p.x, p.y];
    const giro = `translate(${d.x * p.k}px, ${d.y * p.k}px) rotate(${Math.atan2(dy, dx)}rad)`;
    trazo.current!.style.transform = `${giro} scaleX(${Math.hypot(dx, dy) / 100})`;
    largo.current!.style.transform = `${giro} translate(-600px, 0px)`;
    trazo.current!.style.opacity = '1';
    largo.current!.style.opacity = Math.hypot(dx, dy) > 12 ? '1' : '0';
  };
  const sube = (id: number, e: Dedo) => {
    const d = dedo.current;
    if (!d || d.id !== id) return;
    const p = donde(e), ahora = Date.now();
    d.hasta = [p.x, p.y];
    /* Con medio segundo de gracia, por si el reloj de arriba aún no ha saltado. */
    const ya = practica || ahora < m.desde + CORTE_MS + 500 ? m : alDia(m, ahora);
    if (ya !== m) poner(ya);
    else cortar(ahora);
    soltar();
  };

  /* Los navegadores sin eventos de puntero (iOS 12) usan los de dedo. */
  const porDedo = (f: (id: number, e: Dedo) => void) => (e: TouchEvent) => {
    e.preventDefault();
    Array.from(e.changedTouches).forEach((t) => f(t.identifier, t));
  };
  const manos = 'PointerEvent' in window ? {
    onPointerDown: (e: PointerEvent) => {
      if (e.button > 0) return;
      e.preventDefault();
      try { (e.currentTarget as Element).setPointerCapture(e.pointerId); } catch { /* el dedo ya no está */ }
      baja(e.pointerId, e);
    },
    onPointerMove: (e: PointerEvent) => mueve(e.pointerId, e),
    onPointerUp: (e: PointerEvent) => sube(e.pointerId, e),
    onPointerCancel: soltar,
  } : { onTouchStart: porDedo(baja), onTouchMove: porDedo(mueve), onTouchEnd: porDedo(sube), onTouchCancel: soltar };

  return (
    <div class={`mm-movil${practica ? ' mm-practica' : ''}`} {...manos}>
      <div class="mm-marcas">
        {[0, 1, 2].map((k) => (
          <span key={k} class={m.cortes[k] ? 'mm-hecho' : k === i ? 'mm-toca' : ''}>{m.cortes[k] ? porciento(m.cortes[k]!.p) : k + 1}</span>
        ))}
      </div>
      {!practica && <div class="mm-hueco">{!pausa && !fin && <Barra desde={m.desde} />}</div>}
      <div class="mm-tabla" ref={tabla}>
        <Cosa key={`${i}-${n}-${!!hecho?.linea}`} n={n} giro={giro} linea={hecho?.linea} resultado punto={ayuda && !hecho} />
        <i class="mm-largo" ref={largo} />
        <i class="mm-trazo" ref={trazo} />
      </div>
      <p class={`mm-nota${hecho ? ' mm-juicio' : ''}`} aria-live="polite">
        {hecho ? (hecho.linea ? comentario(hecho.p) : '¡Tiempo! Un 0')
          : fallo ? 'Cruza la forma de lado a lado' : `Corta por la mitad: ${FORMAS[n]!.nombre}`}
      </p>
    </div>
  );
}

function Pantalla({ reto }: PropsPantalla<Reto>) {
  return (
    <div class="mm-pantalla">
      <div class="mm-toldo"><p>{mitad.frase(reto)}</p></div>
      <div class="mm-fila">
        {reto.formas.map((n, i) => (
          <div class="mm-tabla" key={i}>
            <Cosa n={n} giro={reto.giros[i]!} />
            {/* Un trazo de puntos que va cambiando de sitio, nunca por el centro: no dice cuál es el bueno. */}
            <svg class="mm-guia" viewBox="0 0 10 100" preserveAspectRatio="none" style={{ animationDelay: `${-i * 1.3}s` }} aria-hidden="true">
              <path d="M5 3V97" stroke={O} stroke-width="8" stroke-dasharray="10 7" />
              <path d="M5 4V96" stroke="#fff" stroke-width="4" stroke-dasharray="8 9" />
            </svg>
          </div>
        ))}
      </div>
      <div class="mm-mostrador" />
    </div>
  );
}

/* Enseña qué hacer: un dedo traza la línea y salen los dos trozos. Todo en CSS. */
function Demo({ reto }: PropsPantalla<Reto>) {
  return (
    <div class="mm-demo" aria-hidden="true">
      <div class="mm-tabla">
        <div class="mm-entera"><Cosa n={reto.formas[0]!} giro={0} /></div>
        <div class="mm-partida"><Cosa n={reto.formas[0]!} giro={0} linea={[50, 0, 50, 100]} /></div>
        <i class="mm-corte" />
        <svg class="mm-mano" viewBox="0 0 60 80"><path d="M20 78C8 62 2 50 6 45s10 1 14 7V10c0-9 13-9 13 0v24c3-5 11-4 12 2 4-3 10-1 10 5v20c0 9-4 13-6 17z" fill="#ffd9b3" stroke={O} stroke-width="4" stroke-linejoin="round" /></svg>
      </div>
    </div>
  );
}

export { mitad };
export const juego: Juego<Reto, Jugada> = { ...mitad, Movil, Pantalla, Demo };
