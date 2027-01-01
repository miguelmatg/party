import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { explota, ganado, mecha, momento, plantar, premio, suma, unaMecha, type Jugada, type Momento, type Reto } from './mecha-reglas.ts';
import type { Juego, PropsMovil, PropsPantalla } from './tipos.ts';
import { recordado } from './guardado.ts';
import './mecha.css';
import { sonar } from '../sonido/sonido.ts';

const TINTA = '#17324d';

/* La bomba no enseña cuánta mecha queda: la chispa está siempre en el mismo sitio. */
function Bomba({ estado }: { estado: 'quieta' | 'arde' | 'pum' }) {
  return (
    <div class={`me-bomba me-${estado}`} aria-hidden="true">
      {estado === 'pum' ? (
        <svg class="me-pum" viewBox="-8 -2 216 216">
          <g fill="#fff8e6" stroke={TINTA} stroke-width="5"><circle cx="42" cy="50" r="24" /><circle cx="165" cy="150" r="27" /><circle cx="160" cy="45" r="17" /><circle cx="36" cy="158" r="16" /></g>
          <path d="M100 4l18 44 38-26-8 46 48 6-40 28 36 34-48 2 10 48-38-28-18 40-16-42-40 28 10-48-46 0 36-32-38-28 46-8-10-46 38 28z" fill="#f0476b" stroke={TINTA} stroke-width="6" stroke-linejoin="round" />
          <path d="M100 38l13 30 27-14-7 31 30 8-28 17 20 27-33-3 1 33-23-23-20 24-2-34-33 5 22-27-27-18 32-7-8-32 27 16z" fill="#ffcf3f" />
          <text x="100" y="116" text-anchor="middle">¡PUM!</text>
        </svg>
      ) : (
        <>
          <div class="me-cuerpo">
            <svg viewBox="0 0 200 200">
              <defs>
                <radialGradient id="me-hierro" cx="35%" cy="30%" r="75%">
                  <stop offset="0" stop-color="#7d92b8" /><stop offset=".45" stop-color="#3b4d70" /><stop offset="1" stop-color="#1b2942" />
                </radialGradient>
              </defs>
              <ellipse cx="96" cy="187" rx="64" ry="9" fill={TINTA} opacity=".3" />
              <path d="M132 66C150 40 140 22 170 32" fill="none" stroke={TINTA} stroke-width="14" stroke-linecap="round" />
              <path d="M132 66C150 40 140 22 170 32" fill="none" stroke="#ffd98f" stroke-width="6" stroke-linecap="round" />
              <rect x="107" y="49" width="42" height="34" rx="6" transform="rotate(38 128 66)" fill="#8796ad" stroke={TINTA} stroke-width="6" />
              <circle cx="94" cy="118" r="68" fill="url(#me-hierro)" stroke={TINTA} stroke-width="6" />
              <ellipse cx="62" cy="84" rx="20" ry="11" transform="rotate(-40 62 84)" fill="#fff" opacity=".55" />
              <g fill="#fff" stroke={TINTA} stroke-width="4"><ellipse cx="76" cy="118" rx="13" ry="16" /><ellipse cx="116" cy="118" rx="13" ry="16" /></g>
              <g fill={TINTA}><circle cx="80" cy="121" r="6" /><circle cx="112" cy="121" r="6" /></g>
              {estado === 'arde'
                ? <ellipse cx="96" cy="154" rx="10" ry="12" fill={TINTA} stroke="#fff" stroke-width="3" />
                : <path d="M80 150q16 14 32 0" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" />}
            </svg>
          </div>
          {estado === 'arde' && (
            <div class="me-chispa">
              <svg viewBox="0 0 60 60">
                <path d="M30 2l6 17 17-8-8 17 14 5-16 6 7 17-16-9-6 12-4-15-18 6 11-15L3 28l18-3-9-17 15 10z" fill="#ffcf3f" stroke="#f0476b" stroke-width="3" stroke-linejoin="round" />
                <circle cx="30" cy="30" r="8" fill="#fff" />
              </svg>
            </div>
          )}
        </>
      )}
    </div>
  );
}

/* Sigue el juego: repinta al cambiar de fase y, mientras `sube`, cambia cada cuadro solo el número
   del premio. El temporizador y la vuelta a primer plano cubren lo que rAF no: el móvil bloqueado. */
function useSigue(mechas: number[], reloj: () => number, visto: Momento, sube: boolean) {
  const [, repinta] = useState(0);
  const numero = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    let cuadro = 0, espera = 0;
    const mira = () => {
      const m = momento(mechas, reloj());
      /* Al dejar de valer 0 también: se enciende el botón. */
      if (m.fase !== visto.fase || m.i !== visto.i || (!visto.premio && m.premio)) return repinta((n) => n + 1);
      const el = numero.current;
      if (el && el.textContent !== String(m.premio)) el.textContent = String(m.premio);
    };
    const gira = () => { mira(); cuadro = requestAnimationFrame(gira); };
    const avisa = () => {
      mira();
      const falta = visto.cambia - reloj();
      if (falta > 0 && falta < Infinity) espera = window.setTimeout(avisa, falta);
    };
    if (sube) gira();
    avisa();
    document.addEventListener('visibilitychange', mira);
    return () => {
      cancelAnimationFrame(cuadro);
      clearTimeout(espera);
      document.removeEventListener('visibilitychange', mira);
    };
  });
  return numero;
}

interface Guardado { desde: number; plantado: (number | null)[] }

/* El reloj de una tanda. Manda el de la página, y el de pared por si aquel se ha parado durmiendo. */
function useTanda(partida: string, mechas: number) {
  const [tanda] = useState(() => {
    const caja = recordado<Guardado>(partida, () => ({ desde: Date.now(), plantado: Array(mechas).fill(null) }));
    const { desde } = caja.valor;
    const inicio = performance.now() - Math.max(0, Date.now() - desde);
    return { caja, plantado: caja.valor.plantado, desde, reloj: (ahora = performance.now()) => Math.max(ahora - inicio, Date.now() - desde) };
  });
  return tanda;
}

const NOMBRES = ['1.ª', '2.ª', '3.ª'];

/* La mecha que falta por arder. */
const PENDIENTE = (
  <svg class="me-falta" viewBox="0 0 20 20" aria-hidden="true">
    <path d="M12.5 7Q13 2 18 3.5" fill="none" stroke={TINTA} stroke-width="2" stroke-linecap="round" />
    <rect x="9" y="4.5" width="6" height="5" rx="1" transform="rotate(38 12 7)" fill={TINTA} />
    <circle cx="8.5" cy="12" r="7" fill={TINTA} />
  </svg>
);

interface PropsMesa { mechas: number[]; ayuda: boolean; partida: string; alTerminar?(j: Jugada | null): void; alMarcar?(texto: string): void; conexion?: number; otra?(): void }

/* Una tanda en el móvil: las tres mechas de verdad o la suelta de la práctica. */
function Mesa({ mechas, ayuda, partida, alTerminar, alMarcar, conexion, otra }: PropsMesa) {
  const tanda = useTanda(partida, mechas.length);
  const [, plantado] = useState(0);
  const t = tanda.reloj();
  const m = momento(mechas, t);
  const mio = tanda.plantado[m.i] ?? null;
  const numero = useSigue(mechas, tanda.reloj, m, m.fase === 'arde' && mio === null);
  const cobrado = ganado(mechas, tanda.plantado, ayuda, t);
  const avisado = useRef(false);

  /* Se manda un momento después de la última explosión, para que se llegue a ver. */
  useEffect(() => {
    if (m.fase !== 'fin' || !alTerminar) return;
    const espera = window.setTimeout(() => {
      if (avisado.current) return;
      avisado.current = true;
      const jugada = ganado(mechas, tanda.plantado, ayuda, Infinity) as Jugada;
      alTerminar(suma(jugada) ? jugada : null);
    }, Math.max(0, explota(mechas, m.i) + 1200 - tanda.reloj()));
    return () => clearTimeout(espera);
  }, [m.fase]);

  /* En la tele se ve quién se ha plantado, a quién le ha explotado y quién sigue. */
  const marca = mio !== null ? 'Plantado' : m.fase === 'arde' ? 'Dentro' : '¡Pum!';
  useEffect(() => alMarcar?.(marca), [marca, conexion]);

  const toque = () => {
    const ahora = performance.now();
    const cuando = tanda.reloj(ahora);
    const nuevo = plantar(mechas, tanda.plantado, cuando);
    if (nuevo !== tanda.plantado) {
      tanda.plantado = nuevo;
      tanda.caja.cambiar({ desde: tanda.desde, plantado: nuevo });
      plantado((n) => n + 1);
    } else if (otra && cuando > explota(mechas, 0) + 700) otra(); /* un toque que llega tarde no enciende otra */
  };

  const arde = m.fase === 'arde';
  const acabado = m.fase === 'fin';
  const puede = (arde && mio === null && m.premio > 0) || (acabado && !!otra);
  const nota = arde
    ? (mio === null ? '¡Plántate antes del pum!' : `Te quedas ${mio}. A ver cuánto aguanta…`)
    : mio !== null ? `¡Pum! Te libraste con ${mio}`
      : ayuda ? `¡Pum! Te llevas un cuarto: ${cobrado[m.i]}` : '¡Pum! Te quedas sin nada';
  const color = arde ? (mio === null ? '' : ' me-bien') : cobrado[m.i] ? ' me-bien' : ' me-mal';

  return (
    <div class={`me-movil${otra ? ' me-practica' : ''}`}>
      {!otra && (
        <>
          <ul class="me-tres">
            {mechas.map((_, i) => (
              <li key={i} class={i === m.i && !acabado ? 'me-ahora' : ''}>
                <small>{NOMBRES[i]}</small><b>{cobrado[i] ?? PENDIENTE}</b>
              </li>
            ))}
          </ul>
          <p class="me-total">{acabado ? 'Total' : 'Llevas'} <b>{suma(cobrado)}</b></p>
        </>
      )}
      <div class="me-centro">
        <Bomba key={`${m.i}${arde}`} estado={arde ? 'arde' : 'pum'} />
        {arde && mio === null
          ? <div class="me-premio" key={`vivo${m.i}`} ref={numero} />
          : <div class={`me-premio${color}`} key="fijo">{arde ? mio : cobrado[m.i]}</div>}
      </div>
      <p class="me-nota">{nota}</p>
      <button type="button" class={`me-boton${puede ? '' : ' me-apagado'}`} aria-disabled={!puede}
        /* iOS 12 no tiene PointerEvent. */
        {...('PointerEvent' in window ? { onPointerDown: toque } : { onTouchStart: toque })}
        onClick={(e) => { if (e.detail === 0) toque(); /* con teclado */ }}>
        {arde ? (mio === null ? '¡Me planto!' : 'Plantado') : acabado ? (otra ? 'Otra vez' : 'Se acabó') : 'Ahí va otra…'}
      </button>
    </div>
  );
}

function Movil({ reto, ayuda, practica, partida, alTerminar, alMarcar, conexion }: PropsMovil<Reto, Jugada>) {
  /* En la práctica la mecha es otra cada vez: las del reto no se enseñan. */
  const [intento, setIntento] = useState<{ n: number; mechas: number[] } | null>(null);
  const encender = () => setIntento((v) => ({ n: v ? v.n + 1 : 0, mechas: [unaMecha(Math.random)] }));
  if (!practica) return <Mesa mechas={reto.mechas} ayuda={ayuda} partida={partida} alTerminar={alTerminar} alMarcar={alMarcar} conexion={conexion} />;
  if (intento) return <Mesa key={intento.n} mechas={intento.mechas} ayuda={ayuda} partida="" otra={encender} />;
  return (
    <div class="me-movil me-practica">
      <div class="me-centro"><Bomba estado="quieta" /><div class="me-premio">0</div></div>
      <p class="me-nota">El premio sube mientras arde</p>
      <button type="button" class="me-boton" onClick={encender}>Encender</button>
    </div>
  );
}

function Pantalla({ reto }: PropsPantalla<Reto>) {
  const [inicio] = useState(() => ({ p: performance.now(), d: Date.now() }));
  const reloj = () => Math.max(performance.now() - inicio.p, Date.now() - inicio.d);
  const t = reloj();
  const m = momento(reto.mechas, t);
  const arde = m.fase === 'arde';
  const numero = useSigue(reto.mechas, reloj, m, arde);
  /* La chispa suena igual siempre: no delata cuánto queda. */
  useEffect(() => {
    if (!arde) {
      sonar('explota');
      return;
    }
    sonar('mecha');
    const t = window.setInterval(() => sonar('mecha'), 600);
    return () => clearInterval(t);
  }, [m.i, arde]);
  return (
    <div class="me-pantalla">
      <div class="me-puesto">
        <Bomba key={`${m.i}${arde}`} estado={arde ? 'arde' : 'pum'} />
        <div class="me-cajon" />
        {!arde && (
          <div class="me-nubes" key={m.i} aria-hidden="true">
            {[0, 60, 120, 180, 240, 300].map((a) => <i key={a} style={{ transform: `rotate(${a}deg)` }}><b /></i>)}
          </div>
        )}
      </div>
      <div class="me-cartel">
        <p>Mecha {m.i + 1} de {reto.mechas.length}</p>
        {arde
          ? <div class="me-premio" key={`vivo${m.i}`} ref={numero} />
          : <div class="me-premio me-mal" key="fijo">{m.premio}</div>}
        <ul class="me-tres">
          {reto.mechas.map((ms, i) => {
            const ya = t >= explota(reto.mechas, i);
            return <li key={i} class={i === m.i && arde ? 'me-ahora' : ''}><small>{NOMBRES[i]}</small><b>{ya ? premio(ms / 1000) : PENDIENTE}</b></li>;
          })}
        </ul>
      </div>
    </div>
  );
}

/* Enseña qué hacer: sube el premio, un dedo se planta y después explota. Todo en CSS. */
function Demo() {
  return (
    <div class="me-demo" aria-hidden="true">
      <div class="me-escena">
        <div class="me-antes"><Bomba estado="arde" /></div>
        <div class="me-despues"><Bomba estado="pum" /></div>
      </div>
      <div class="me-lado">
        <div class="me-cifra">
          {[1, 3, 6, 10].map((n, i) => <span key={n} style={{ animationDelay: `${i}s` }}>{n}</span>)}
          <span class="me-queda">15</span>
        </div>
        <div class="me-pulsador">¡Me planto!</div>
        <svg viewBox="0 0 60 80"><path d="M20 78C8 62 2 50 6 45s10 1 14 7V10c0-9 13-9 13 0v24c3-5 11-4 12 2 4-3 10-1 10 5v20c0 9-4 13-6 17z" fill="#ffd9b3" stroke={TINTA} stroke-width="4" stroke-linejoin="round" /></svg>
      </div>
    </div>
  );
}

export { mecha };
export const juego: Juego<Reto, Jugada> = { ...mecha, sinTerminar: '¡Pum, pum, pum!', Movil, Pantalla, Demo };
