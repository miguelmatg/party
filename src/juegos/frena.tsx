import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { ComponentChildren, RefObject } from 'preact';
import {
  ANCHO, ARRANCA, BORDE, SUELOS, TOPE, avance, frena, frenada, frenar, mejor, momento, raya, total, velocidad,
  type Jugada, type Reto,
} from './frena-reglas.ts';
import type { Juego, PropsMovil, PropsPantalla } from './tipos.ts';
import { recordado } from './guardado.ts';
import './frena.css';

const T = '#17324d';
const NOMBRE_SUELO = { seco: 'Seco', mojado: 'Mojado', hielo: '¡Hielo!' };
const ASFALTO = { seco: '#6b7488', mojado: '#46699b', hielo: '#c4eef8' };

/* Mira a la derecha: el morro es el borde derecho. La gallina se tapa los ojos con el ala. */
function Coche() {
  return (
    <svg class="fr-coche" viewBox="0 0 100 72">
      <g class="fr-humo" fill="#fff8e6" stroke={T} stroke-width="2"><circle cx="5" cy="62" r="7" /><circle cx="-6" cy="56" r="5" /><circle cx="-2" cy="67" r="4" /></g>
      <g stroke={T} stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round">
        <path d="M27 38q-2-20 12-24l3 24z" fill="#fff" />
        <path d="M47 9q-1-8 5-6 3-5 7 0 7-1 4 7z" fill="#f0476b" />
        <path d="M42 38q-3-30 14-30 15 0 13 22l-2 10z" fill="#fff" />
        <path d="M68 20l11 5-11 5z" fill="#ffb01f" />
        <path d="M67 31q4 8-3 8z" fill="#f0476b" />
        <g class="fr-ojo"><circle cx="61" cy="20" r="3" fill={T} stroke="none" /></g>
        <path class="fr-ala" d="M40 36q2-20 20-21l11 2-5 4 6 3-8 3 3 4q-10 11-27 5z" fill="#ffe9b0" />
        <path d="M72 40l4-20" fill="none" stroke-width="5" />
        <path d="M4 58V40q0-6 7-6h18q6 12 24 8l24-3q19 2 19 15v4q0 4-5 4H8q-4 0-4-4z" fill="#d9482b" />
        <path d="M9 40h15" fill="none" stroke="#ff9a7a" />
        <circle cx="91" cy="47" r="4" fill="#ffcf3f" />
        <circle cx="24" cy="60" r="10" fill={T} /><circle cx="76" cy="60" r="10" fill={T} />
        <circle cx="24" cy="60" r="3.5" fill="#fff8e6" stroke="none" /><circle cx="76" cy="60" r="3.5" fill="#fff8e6" stroke="none" />
      </g>
    </svg>
  );
}

function Paracaidas() {
  return (
    <svg class="fr-chute" viewBox="0 0 100 72">
      <g stroke={T} stroke-width="3" stroke-linejoin="round" fill="none">
        <path d="M6 30L48 70M94 30L52 70M34 30l14 40M66 30L52 70" stroke-width="2" />
        <path d="M4 32Q6 2 50 2t46 30q-11-8-23 0-11-8-23 0-12-8-23 0-12-8-23 0z" fill="#ffcf3f" />
        <path d="M27 32Q28 6 50 2q22 4 23 30-11-8-23 0-12-8-23 0z" fill="#fff8e6" />
      </g>
    </svg>
  );
}

/* El paisaje: la carretera hasta el borde (36 de 40) y el barranco con su río. */
function Escenario({ s, caja, children }: { s: number; caja?: RefObject<HTMLDivElement>; children?: ComponentChildren }) {
  const suelo = SUELOS[s] || 'seco';
  return (
    <div class="fr-escena" ref={caja}>
      <svg class="fr-montes" viewBox="0 0 400 60" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 40Q50 2 110 34T230 26T340 30T400 22V60H0Z" fill="#9bd86a" />
        <path d="M0 52Q80 26 170 48T360 44V60H0Z" fill="#6cbb4a" />
      </svg>
      <svg class="fr-suelo" viewBox="0 0 400 100" preserveAspectRatio="none" aria-hidden="true">
        <path d="M360 0h40v100h-40z" fill="#33466b" />
        <path d="M352 78q12-8 24 0t24 0v22h-48z" fill="#35bcd6" />
        <path d="M0 0H360L356 24L364 40L353 58L361 76L350 100H0Z" fill="#d08b52" stroke={T} stroke-width="3" vector-effect="non-scaling-stroke" />
        <path d="M30 48h40M120 70h56M230 52h34M290 82h30M60 88h26" stroke="#a96a38" stroke-width="5" stroke-linecap="round" vector-effect="non-scaling-stroke" />
        <path d="M0 0H360L358 24H0Z" fill={ASFALTO[suelo]} stroke={T} stroke-width="3" vector-effect="non-scaling-stroke" />
        {suelo === 'seco' && <path d="M8 12H350" stroke="#fff8e6" stroke-width="3" stroke-dasharray="22 20" />}
        {suelo === 'mojado' && <g fill="#a9dcf5">{[30, 105, 170, 250, 318].map((x, i) => <ellipse key={x} cx={x} cy={i % 2 ? 16 : 10} rx="22" ry="5" />)}</g>}
        {suelo === 'hielo' && <path d="M20 18l22-13M44 18l12-7M130 18l22-13M215 18l22-13M239 18l12-7M310 18l22-13" stroke="#fff" stroke-width="4" stroke-linecap="round" />}
        {/* El final de la carretera, a rayas, y la otra orilla. */}
        <path d="M336 1.5h23.6l-.4 5h-23.2zM336 12h22.8l-.4 6H336z" fill="#f0476b" />
        <path d="M400 30l-9 12 5 16-7 18 4 24h7z" fill="#d08b52" stroke={T} stroke-width="3" vector-effect="non-scaling-stroke" />
      </svg>
      {children}
    </div>
  );
}

interface Guardado { desde: number; frenadas: (number | null)[] }

/* El reloj manda: el de la página, y el de pared por si aquel se ha parado durmiendo. */
function useTanda(partida: string) {
  const [tanda] = useState(() => {
    const caja = recordado<Guardado>(partida, () => ({ desde: Date.now(), frenadas: [null, null, null] }));
    const { desde } = caja.valor;
    const inicio = performance.now() - Math.max(0, Date.now() - desde);
    return { caja, desde, frenadas: caja.valor.frenadas, reloj: (ahora = performance.now()) => Math.max(ahora - inicio, Date.now() - desde) };
  });
  return tanda;
}

/* Cómo está el intento en el momento `t`: dónde se dibuja el coche y qué le pasa. */
function estado(reto: Reto, ayuda: boolean, frenadas: (number | null)[], t: number) {
  const m = momento(reto, ayuda, frenadas, t);
  const v = velocidad(reto, ayuda), d = reto.salidas[m.i]!, freno = frenadas[m.i] ?? null;
  const f = frenada(d, v, reto.s, freno);
  const marcha = m.u - ARRANCA;
  const terminado = marcha >= f.fin;
  const cae = terminado && f.cm === null;
  const tras = (marcha - f.fin) / 1000;
  /* Pasado el borde flota un momento y baja en paracaídas. */
  const morro = cae ? BORDE + Math.min(4.2, tras * 14) : BORDE - d + avance(v, reto.s, freno, Math.min(marcha, f.fin));
  const baja = cae ? Math.max(0, Math.min(1, (tras - 0.55) / 0.85)) : 0;
  const que = !terminado ? (marcha < 0 ? 'espera' : freno !== null ? 'frena' : 'va')
    : cae ? (tras < 0.5 ? 'flota' : 'cae') : f.cm! < 100 ? 'susto' : 'parado';
  return { ...m, morro, baja, que, cm: f.cm, terminado };
}

const NOMBRES = ['1.ª', '2.ª', '3.ª'];

interface PropsMesa { reto: Reto; ayuda: boolean; partida: string; alTerminar?(j: Jugada): void; alMarcar?(texto: string): void; conexion?: number; otra?(): void }

function Mesa({ reto, ayuda, partida, alTerminar, alMarcar, conexion, otra }: PropsMesa) {
  const tanda = useTanda(partida);
  const [, repinta] = useState(0);
  const caja = useRef<HTMLDivElement>(null);
  const coche = useRef<HTMLDivElement>(null);
  const e = estado(reto, ayuda, tanda.frenadas, tanda.reloj());
  const clave = `${e.i}${e.que}${e.acabado}`;

  /* El coche se mueve cada cuadro según el reloj; Preact solo repinta al cambiar de estado. */
  useLayoutEffect(() => {
    let cuadro = 0;
    const pinta = () => {
      const a = estado(reto, ayuda, tanda.frenadas, tanda.reloj());
      const el = caja.current!, c = coche.current!;
      const x = (a.morro / ANCHO) * el.clientWidth - c.offsetWidth;
      const y = a.baja * (el.clientHeight - c.offsetTop - c.offsetHeight);
      c.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      if (`${a.i}${a.que}${a.acabado}` !== clave) repinta((n) => n + 1);
      else if (!a.acabado) cuadro = requestAnimationFrame(pinta);
    };
    pinta();
    return () => cancelAnimationFrame(cuadro);
  });

  /* Los resultados que ya se saben. */
  const hechos = reto.salidas.map((d, i) => (i < e.i || (i === e.i && e.terminado)
    ? frenada(d, velocidad(reto, ayuda), reto.s, tanda.frenadas[i] ?? null).cm : undefined));
  const sabidos = hechos.filter((h) => h !== undefined) as Jugada;
  const top = mejor(sabidos);

  const marca = !sabidos.length ? '' : top > TOPE ? 'Al barranco' : `A ${top} cm`;
  useEffect(() => { if (marca) alMarcar?.(marca); }, [marca, conexion]);

  const avisado = useRef(false);
  useEffect(() => {
    if (!e.acabado || !alTerminar || avisado.current) return;
    avisado.current = true;
    alTerminar(sabidos);
  }, [e.acabado]);

  /* Por si la página no pinta cuadros (móvil bloqueado). */
  const fin = total(reto, ayuda, tanda.frenadas);
  useEffect(() => {
    const despierta = () => repinta((n) => n + 1);
    const t = window.setTimeout(despierta, Math.max(0, fin - tanda.reloj()) + 20);
    /* El reloj se para con el móvil dormido: al volver se mira la hora. */
    document.addEventListener('visibilitychange', despierta);
    window.addEventListener('pageshow', despierta);
    return () => { clearTimeout(t); document.removeEventListener('visibilitychange', despierta); window.removeEventListener('pageshow', despierta); };
  }, [fin]);

  const toque = () => {
    const cuando = tanda.reloj(performance.now());
    const nuevo = frenar(reto, ayuda, tanda.frenadas, cuando);
    if (nuevo !== tanda.frenadas) {
      tanda.frenadas = nuevo;
      tanda.caja.cambiar({ desde: tanda.desde, frenadas: nuevo });
      repinta((n) => n + 1);
    } else if (otra && e.acabado) otra();
  };

  const listo = e.que === 'va';
  const puede = listo || (e.acabado && !!otra);
  const suelo = SUELOS[reto.s] || 'seco';
  const dicho = !e.terminado ? null : e.cm === null ? '¡Al barranco!' : `${e.cm} cm`;

  return (
    <div class={`fr-movil${otra ? ' fr-practica' : ''}${e.acabado ? ' fr-fin' : ''}`}>
      {!otra && (
        <ul class="fr-tres">
          {hechos.map((h, i) => (
            <li key={i} class={i === e.i && !e.acabado ? 'fr-ahora' : h !== undefined && h === top ? 'fr-mejor' : h === null ? 'fr-mal' : ''}>
              <small>{NOMBRES[i]}</small>
              <b>{h === undefined ? '–' : h === null ? '✗' : <>{h}<i> cm</i></>}</b>
            </li>
          ))}
        </ul>
      )}
      <Escenario s={reto.s} caja={caja}>
        <p class="fr-piso">{NOMBRE_SUELO[suelo]}</p>
        {ayuda && <i class="fr-raya" style={{ left: `${(raya(reto) / ANCHO) * 100}%` }} />}
        <div class={`fr-auto fr-es-${e.que}`} ref={coche} key={e.i}>
          {e.que === 'cae' && <Paracaidas />}
          <div class="fr-mece"><Coche /></div>
        </div>
        {dicho && <p class={`fr-dicho${e.cm === null ? ' fr-mal' : ''}`} key={`d${e.i}`}>{dicho}</p>}
      </Escenario>
      <p class="fr-nota">
        {e.acabado ? (top > TOPE ? (otra ? 'Te has caído' : 'Tres veces al barranco') : `${otra ? 'Has quedado' : 'Tu mejor:'} a ${top} cm`)
          : ayuda ? 'Frena al pisar la raya' : 'Cuanto más cerca, mejor'}
      </p>
      <button type="button" class={`fr-boton${puede ? ' fr-listo' : ''}`} aria-disabled={!puede}
        /* iOS 12 no tiene PointerEvent. */
        {...('PointerEvent' in window
          ? { onPointerDown: (ev: PointerEvent) => { if (ev.isPrimary) toque(); } }
          : { onTouchStart: (ev: TouchEvent) => { ev.preventDefault(); if (ev.touches.length === 1) toque(); } })}
        onClick={(ev) => { if (ev.detail === 0) toque(); /* con teclado */ }}>
        {e.acabado ? (otra ? 'Otra vez' : 'Se acabó') : '¡Frena!'}
      </button>
    </div>
  );
}

function Movil({ reto, ayuda, practica, partida, alTerminar, alMarcar, conexion }: PropsMovil<Reto, Jugada>) {
  /* En la práctica, un solo intento en seco y con otra distancia cada vez. */
  const [intento, setIntento] = useState<{ n: number; reto: Reto } | null>(null);
  const probar = () => setIntento((v) => ({ n: v ? v.n + 1 : 0, reto: { v: 10, s: 3, salidas: [26 + Math.random() * 8] } }));
  if (!practica) return <Mesa reto={reto} ayuda={ayuda} partida={partida} alTerminar={alTerminar} alMarcar={alMarcar} conexion={conexion} />;
  if (intento) return <Mesa key={intento.n} reto={intento.reto} ayuda={ayuda} partida="" otra={probar} />;
  return (
    <div class="fr-movil fr-practica">
      <Escenario s={3}>
        <div class="fr-auto fr-aparcado"><div class="fr-mece"><Coche /></div></div>
      </Escenario>
      <p class="fr-nota">Arranca solo. Tú frenas</p>
      <button type="button" class="fr-boton fr-listo" onClick={probar}>Arrancar</button>
    </div>
  );
}

function Pantalla({ reto }: PropsPantalla<Reto>) {
  const suelo = SUELOS[reto.s] || 'seco';
  return (
    <div class="fr-pantalla">
      <Escenario s={reto.s}>
        <p class="fr-piso">{NOMBRE_SUELO[suelo]}</p>
        <div class="fr-auto fr-asoma"><div class="fr-mece"><Coche /></div></div>
      </Escenario>
    </div>
  );
}

/* Enseña qué hacer: uno frena al borde y otro se cae. Todo en CSS. */
function Demo() {
  return (
    <div class="fr-demo" aria-hidden="true">
      <div class="fr-carriles">
        <Escenario s={3}>
          <div class="fr-auto fr-d-bien"><div class="fr-mece"><Coche /></div></div>
          <b class="fr-d-si">✓</b>
        </Escenario>
        <Escenario s={3}>
          <div class="fr-auto fr-d-mal"><Paracaidas /><div class="fr-mece"><Coche /></div></div>
          <b class="fr-d-no">✗</b>
        </Escenario>
      </div>
      <div class="fr-lado">
        <div class="fr-pulsador">¡Frena!</div>
        <svg viewBox="0 0 60 80"><path d="M20 78C8 62 2 50 6 45s10 1 14 7V10c0-9 13-9 13 0v24c3-5 11-4 12 2 4-3 10-1 10 5v20c0 9-4 13-6 17z" fill="#ffd9b3" stroke={T} stroke-width="4" stroke-linejoin="round" /></svg>
      </div>
    </div>
  );
}

export { frena };
export const juego: Juego<Reto, Jugada> = { ...frena, Movil, Pantalla, Demo };
