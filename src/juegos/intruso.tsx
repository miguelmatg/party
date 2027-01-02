import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import {
  intruso, tableros, girar, empezar, tocar, DURA, SE_MUEVE, TOTAL,
  type Cambio, type Dibujo, type Estado, type Jugada, type Reto,
} from './intruso-reglas.ts';
import { recordado } from './guardado.ts';
import type { Juego, PropsMovil } from './tipos.ts';
import './intruso.css';

const TINTA = '#17324d';
const dato = (svg: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

/* Cada dibujo, en una casilla de 60: `pinta(q)` lo hace con (q) o sin la pieza que se le puede quitar,
   `sobra` es lo que se le puede añadir y `postura` lo pone de otra manera. */
interface Figura { pinta(q: boolean, postura?: boolean): string; sobra: string; postura?: string }

const FIGURAS: Record<Dibujo, Figura> = {
  gallina: {
    pinta: (cresta) => `${cresta ? '<path d="M33 16c-4-6 1-11 5-7 0-7 8-7 8-1 5-3 9 3 3 8z" fill="#e8384f"/>' : ''}
<path d="M24 47v9m-4 0h8M35 47v9m-4 0h8" fill="none" stroke="#e08a1e" stroke-width="3"/>
<path d="M14 34L4 18q9 0 12 7 0-9 8-8 1 8 6 14z" fill="#d9a066"/>
<path d="M33 19c2-8 17-8 17 3 0 5-2 7-1 11 4 11-5 18-19 18S9 44 10 34c1-7 9-9 17-6 6 1 6-3 6-9z" fill="#fff"/>
<path d="M18 36q6 11 18 3-6-7-18-3z" fill="#f0e2bb"/>
<path d="M49 20l9 4-9 4z" fill="#ffb32b"/><path d="M47 29q6 5 0 9-4-3 0-9z" fill="#e8384f"/>
<circle cx="43" cy="21" r="2.6" fill="${TINTA}" stroke="none"/>`,
    sobra: '<ellipse cx="50" cy="49" rx="7" ry="9" fill="#ffd98f"/>',
    postura: 'rotate(38 30 34)',
  },
  botijo: {
    pinta: (asa) => `${asa ? '<path d="M18 24C17 2 43 2 42 24" fill="none" stroke-width="8"/><path d="M18 24C17 2 43 2 42 24" fill="none" stroke="#e08a4e" stroke-width="3.5"/>' : ''}
<path d="M44 30l11-12 5 5-11 14z" fill="#d9773f"/>
<path d="M12 22l-3-10h12l-2 11z" fill="#d9773f"/>
<path d="M30 20c15 0 22 10 21 19-1 8-7 12-10 14l1 4H18l1-4c-3-2-9-6-10-14-1-9 6-19 21-19z" fill="#e08a4e"/>
<path d="M10 38q20 8 40 0" fill="none" stroke="#fff3d6" stroke-width="4"/>
<path d="M16 31q3-6 9-7" fill="none" stroke="#fff" stroke-width="3"/>`,
    sobra: '<path d="M15 13V8" fill="none"/><g fill="#fff"><circle cx="10" cy="7" r="4"/><circle cx="20" cy="7" r="4"/><circle cx="15" cy="4" r="4"/></g><circle cx="15" cy="8" r="3.5" fill="#ffcf3f"/>',
    postura: 'rotate(40 30 36)',
  },
  farol: {
    pinta: (argolla) => `${argolla ? '<circle cx="30" cy="9" r="6" fill="none" stroke-width="6"/><circle cx="30" cy="9" r="6" fill="none" stroke="#ffcf3f" stroke-width="2"/>' : ''}
<path d="M19 25l-3 22h28l-3-22z" fill="#bfe9f5"/>
<path d="M30 29c7 8 6 14 0 14s-7-6 0-14z" fill="#ffb32b"/>
<path d="M23 25l-1 22M37 25l1 22" fill="none"/>
<path d="M13 26l10-11h14l10 11z" fill="#3f8f6b"/>
<path d="M14 47h32l-3 8H17z" fill="#3f8f6b"/>`,
    sobra: '<path d="M30 49l-13-8v16zM30 49l13-8v16z" fill="#f0476b"/><circle cx="30" cy="49" r="4.5" fill="#f0476b"/>',
    postura: 'rotate(35 30 32)',
  },
  pez: {
    pinta: (aleta) => `${aleta ? '<path d="M20 22q3-17 22-13-2 7 0 13z" fill="#ffcf3f"/>' : ''}
<path d="M19 33L5 19q-4 14 0 30z" fill="#ffcf3f"/>
<path d="M14 34c9-19 35-19 43 0-8 18-34 18-43 0z" fill="#ff8a3d"/>
<path d="M37 22q-7 12 0 25" fill="none"/>
<path d="M26 37q8-2 9 7-8 2-9-7z" fill="#ffcf3f"/>
<circle cx="46" cy="30" r="5" fill="#fff"/><circle cx="47" cy="30" r="2.4" fill="${TINTA}" stroke="none"/>
<path d="M56 37l-7 2" fill="none"/>`,
    sobra: '<g fill="#bfe9f5"><circle cx="51" cy="11" r="6.5"/><circle cx="41" cy="53" r="4"/></g>',
    postura: 'matrix(-1 0 0 1 60 0)',
  },
  bota: {
    pinta: (tacon) => `${tacon ? '<path d="M14 45h14v11H16z" fill="#5a3320"/>' : ''}
<path d="M14 8h21l-2 24c3 4 20 4 21 13v4H14c2-14 2-27 0-41z" fill="#b5652f"/>
<path d="M30 47h25v5H30z" fill="#5a3320"/>
<path d="M13 7h23v8H13z" fill="#ffd98f"/>
<path d="M22 22l9 6m0-6l-9 6m0 3l9 6m0-6l-9 6" fill="none" stroke="#fff8e6" stroke-width="2"/>`,
    sobra: '<path d="M16 37H9" fill="none" stroke-width="4"/><path d="M8 28l3 6 7 0-5 4 3 7-8-4-6 5 2-8-3-5 6-1z" fill="#ffcf3f"/>',
    postura: 'rotate(-35 32 34)',
  },
  sombrero: {
    pinta: (pluma) => `${pluma ? '<path d="M39 30C38 14 46 4 57 5c1 12-7 22-15 27z" fill="#3fa9d9"/><path d="M41 31L53 10" fill="none" stroke-width="1.6"/>' : ''}
<ellipse cx="30" cy="43" rx="27" ry="10" fill="#f2c45a"/>
<path d="M15 42l3-21c1-8 23-8 24 0l3 21c-7 5-23 5-30 0z" fill="#f2c45a"/>
<path d="M16 34q14 5 28 0l1 8c-7 5-23 5-30 0z" fill="#d9482b"/>`,
    sobra: '<g fill="#fff"><circle cx="17" cy="32" r="5"/><circle cx="27" cy="33" r="5"/><circle cx="22" cy="28" r="5"/><circle cx="19" cy="40" r="5"/><circle cx="26" cy="40" r="5"/></g><circle cx="22" cy="35" r="4.5" fill="#f0476b"/>',
    postura: 'rotate(-24 30 36)',
  },
  queso: {
    pinta: (banderin) => `${banderin ? '<path d="M38 27V5" fill="none"/><path d="M38 5l17 6-17 7z" fill="#e8384f"/>' : ''}
<path d="M6 33L50 22l5 11z" fill="#ffe27a"/>
<path d="M6 33h49v20H6z" fill="#ffc72e"/>
<g fill="#d9930f"><circle cx="17" cy="42" r="4.5"/><circle cx="34" cy="47" r="3.5"/><circle cx="46" cy="40" r="4"/></g>`,
    sobra: '<g fill="#aab4c4"><circle cx="9" cy="42" r="5"/><circle cx="23" cy="42" r="5"/><ellipse cx="16" cy="51" rx="10" ry="8"/></g><g fill="' + TINTA + '" stroke="none"><circle cx="12" cy="49" r="1.8"/><circle cx="20" cy="49" r="1.8"/></g><circle cx="16" cy="55" r="2" fill="#f0476b"/>',
    postura: 'matrix(-1 0 0 1 60 0)',
  },
  gato: {
    pinta: (cola, otra) => `${cola ? `<g${otra ? ' transform="matrix(-1 0 0 1 60 0)"' : ''}><path d="M38 51c20 4 19-10 13-19" fill="none" stroke-width="10"/><path d="M38 51c20 4 19-10 13-19" fill="none" stroke="#8d96a8" stroke-width="5"/></g>` : ''}
<path d="M19 55c-5-15 1-25 11-25s16 10 11 25z" fill="#8d96a8"/>
<path d="M25 55v-9m10 9v-9" fill="none"/>
<g${otra ? ' transform="rotate(-28 30 34)"' : ''}><path d="M16 22l-1-17 12 8h6l12-8-1 17c3 20-31 20-28 0z" fill="#8d96a8"/>
<g fill="${TINTA}" stroke="none"><circle cx="24" cy="22" r="2.8"/><circle cx="36" cy="22" r="2.8"/></g>
<path d="M27 28h6l-3 3z" fill="#f0476b"/><path d="M21 29l-10-2m10 5l-9 3m27-6l10-2m-10 5l9 3" fill="none" stroke-width="1.4"/></g>`,
    sobra: '<path d="M30 39l-13-7v15zM30 39l13-7v15z" fill="#e8384f"/><circle cx="30" cy="39" r="4" fill="#ffcf3f"/>',
  },
  tambor: {
    pinta: (palillo) => `<path d="M8 27v20c0 12 44 12 44 0V27z" fill="#e8384f"/>
<path d="M10 33l8 20 9-18 8 20 8-20 7 15" fill="none" stroke="#fff3d6" stroke-width="2.5"/>
<path d="M8 47c0 12 44 12 44 0" fill="none" stroke="#ffcf3f" stroke-width="4"/>
<ellipse cx="30" cy="27" rx="22" ry="8" fill="#fff3d6"/>
<path d="M27 27L10 9" fill="none" stroke-width="6"/><path d="M27 27L10 9" fill="none" stroke="#d9a066" stroke-width="2"/><circle cx="10" cy="9" r="4.5" fill="#d9a066"/>
${palillo ? '<path d="M33 27L50 9" fill="none" stroke-width="6"/><path d="M33 27L50 9" fill="none" stroke="#d9a066" stroke-width="2"/><circle cx="50" cy="9" r="4.5" fill="#d9a066"/>' : ''}`,
    sobra: '<path d="M30 25V3" fill="none"/><path d="M30 3l15 5-15 7z" fill="#3fa9d9"/>',
    postura: 'rotate(24 30 34)',
  },
  flor: {
    pinta: (hoja, mustia) => `<path d="M30 56V${mustia ? '27C30 14 44 12 46 28' : '22'}" fill="none" stroke-width="7"/><path d="M30 56V${mustia ? '27C30 14 44 12 46 28' : '22'}" fill="none" stroke="#4f9a3d" stroke-width="2.6"/>
<path d="M29 50C20 54 10 49 9 39c11-2 19 3 20 11z" fill="#6cbb4a"/>
${hoja ? '<path d="M31 45c9 4 19-1 20-11-11-2-19 3-20 11z" fill="#6cbb4a"/>' : ''}
<g${mustia ? ' transform="translate(16 12)"' : ''}><g fill="#f77fb0"><circle cx="30" cy="10" r="7.5"/><circle cx="41" cy="18" r="7.5"/><circle cx="37" cy="30" r="7.5"/><circle cx="23" cy="30" r="7.5"/><circle cx="19" cy="18" r="7.5"/></g><circle cx="30" cy="21" r="7.5" fill="#ffcf3f"/></g>`,
    sobra: '<g fill="#fff"><ellipse cx="45" cy="44" rx="4" ry="6" transform="rotate(-25 45 44)"/><ellipse cx="52" cy="44" rx="4" ry="6" transform="rotate(25 52 44)"/></g><ellipse cx="49" cy="51" rx="9" ry="6.5" fill="#ffcf3f"/><path d="M47 45v12m6-11v10" fill="none" stroke-width="3"/>',
  },
};

/** El SVG de un dibujo, tal cual o con su cambio. */
export function svgDe(d: Dibujo, cambio?: Cambio): string {
  const f = FIGURAS[d];
  const otra = cambio === 'postura';
  const gira = cambio === 'reves' ? 'rotate(180 30 30)' : otra ? f.postura : undefined;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="180" height="180" viewBox="0 0 60 60"><g stroke="${TINTA}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"${gira ? ` transform="${gira}"` : ''}>${f.pinta(cambio !== 'falta', otra)}${cambio === 'sobra' ? f.sobra : ''}</g></svg>`;
}

const hechas: Record<string, string> = {};
const imagen = (d: Dibujo, c?: Cambio) => hechas[`${d} ${c}`] || (hechas[`${d} ${c}`] = dato(svgDe(d, c)));

const BIGOTE = dato(`<svg xmlns="http://www.w3.org/2000/svg" width="120" height="60" viewBox="0 0 40 20"><path d="M20 7c5-7 11-3 12 1s4 5 7 1c0 10-12 14-19 5C13 23 1 19 1 9c3 4 6 3 7-1s7-8 12-1z" fill="#3a2418" stroke="#fff8e6" stroke-width="1.4"/></svg>`);
const MALETA = dato(`<svg xmlns="http://www.w3.org/2000/svg" width="90" height="75" viewBox="0 0 30 25"><g stroke="${TINTA}" stroke-width="2" stroke-linejoin="round"><path d="M10 8V3h10v5" fill="none"/><rect x="2" y="7" width="26" height="16" rx="3" fill="#b5652f"/><path d="M8 7v16M22 7v16" stroke="#ffd98f"/></g></svg>`);

/* Al pillarlo: se le cae el bigote postizo y sale corriendo con la maleta. */
function Huida({ src }: { src: string }) {
  return (
    <>
      <span class="in-huye"><img src={src} alt="" /><img class="in-maleta" src={MALETA} alt="" /></span>
      <img class="in-bigote" src={BIGOTE} alt="" />
    </>
  );
}

const sitioEn = (i: number, lado: number) => ({ left: `${(i % lado) * 100 / lado}%`, top: `${Math.floor(i / lado) * 100 / lado}%`, width: `${100 / lado}%`, height: `${100 / lado}%` });

/* El primer dedo y nada más. iOS 12 no tiene PointerEvent. */
function alTocar(hacer: () => void) {
  return {
    ...('PointerEvent' in window
      ? { onPointerDown: (e: PointerEvent) => { if (e.isPrimary !== false) hacer(); } }
      : { onTouchStart: (e: TouchEvent) => { e.preventDefault(); if (e.touches.length === 1) hacer(); } }),
    onClick: (e: MouseEvent) => { if (e.detail === 0) hacer(); /* con teclado */ },
  };
}

interface PropsMesa { reto: Reto; ayuda: boolean; partida: string; practica: boolean; alTerminar(j: Jugada | null): void; alMarcar(t: string): void; conexion: number }

function Mesa({ reto, ayuda, partida, practica, alTerminar, alMarcar, conexion }: PropsMesa) {
  /* La práctica no tiene fin ni enseña los tableros del reto. */
  const [semilla] = useState(() => (practica ? Math.floor(Math.random() * 1e9) : reto.semilla));
  const [memoria] = useState(() => recordado<Estado>(partida, () => empezar(Date.now(), Math.floor(Math.random() * 8))));
  const [e, setE] = useState(memoria.valor);
  const [, repinta] = useState(0);
  const [malo, setMalo] = useState(-1);
  /* Lo último, sin esperar a repintar: dos toques seguidos no se pisan. */
  const ahoraE = useRef(e);
  const avisado = useRef(false);
  const dura = practica ? Infinity : DURA;
  const total = practica ? Infinity : TOTAL;
  const vuelta = practica ? Math.floor(e.n / TOTAL) : 0;
  const lista = useMemo(() => tableros({ semilla: semilla + vuelta, vez: reto.vez }, practica || ayuda), [semilla, vuelta, ayuda]);

  const ahora = Date.now();
  const fin = ahora >= e.desde + dura || e.n >= total;
  const huyendo = ahora < e.ini && e.n > 0;
  const castigado = ahora < e.castigo;
  const cual = huyendo ? e.n - 1 : e.n;
  const t = lista[cual % TOTAL] ?? lista[TOTAL - 1]!;
  const raro = girar(t.sitio, t.lado, e.giro);
  const mueve = ayuda && !huyendo && ahora >= e.ini + SE_MUEVE;

  /* Se repinta cuando toca que cambie algo. */
  useEffect(() => {
    const luego = [e.ini, e.castigo, ayuda ? e.ini + SE_MUEVE : 0, e.desde + dura]
      .filter((x) => x > Date.now() && x < Infinity);
    if (!luego.length) return;
    const espera = window.setTimeout(() => repinta((n) => n + 1), Math.min(...luego) - Date.now());
    return () => clearTimeout(espera);
  });

  /* Los relojes se paran con el móvil dormido: al volver se mira la hora, sin esperar a un toque. */
  useEffect(() => {
    const despierta = () => repinta((n) => n + 1);
    document.addEventListener('visibilitychange', despierta);
    window.addEventListener('pageshow', despierta);
    return () => { document.removeEventListener('visibilitychange', despierta); window.removeEventListener('pageshow', despierta); };
  }, []);

  useEffect(() => {
    if (!fin || practica || avisado.current) return;
    avisado.current = true;
    alTerminar(e.n ? { n: e.n, ms: Math.min(DURA, e.ms) } : null);
  }, [fin]);

  useEffect(() => { if (e.n) alMarcar(`Van ${e.n}`); }, [e.n, conexion]);

  const toque = (i: number) => {
    const antes = ahoraE.current;
    const b = lista[antes.n % TOTAL];
    if (!b) return;
    const acierto = i === girar(b.sitio, b.lado, antes.giro);
    const nuevo = tocar(antes, acierto, Date.now(), dura, total);
    if (nuevo === antes) return;
    ahoraE.current = nuevo;
    memoria.cambiar(nuevo);
    setMalo(acierto ? -1 : i);
    setE(nuevo);
  };

  /* La barra empieza por donde vaya el reloj. */
  const [retraso] = useState(() => `${-Math.max(0, Date.now() - e.desde)}ms`);

  if (fin && !practica) {
    return (
      <div class="in-movil in-fin">
        <img src={imagen('gallina')} alt="" />
        <p class="in-total">{intruso.texto({ n: e.n, ms: e.ms }, reto)}</p>
        <p class="in-nota">¡Se acabó el tiempo!</p>
      </div>
    );
  }
  return (
    <div class="in-movil">
      <p class="in-van">{e.n ? <>Van <b>{e.n}</b></> : 'Toca el distinto'}</p>
      {!practica && <div class="in-reloj"><i style={{ animationDelay: retraso }} /></div>}
      <div class={`in-tabla in-n${t.lado}${castigado ? ' in-castigo' : huyendo ? '' : ' in-listo'}`}>
        <div class="in-dentro">
          {Array.from({ length: t.lado * t.lado }, (_, i) => {
            const src = imagen(t.dibujo, i === raro ? t.cambio : undefined);
            return (
              <button type="button" class={`in-casilla${mueve && i === raro ? ' in-mueve' : ''}`} key={`${cual}-${i}`} style={sitioEn(i, t.lado)}
                aria-label={`Casilla ${i + 1}`} {...alTocar(() => toque(i))}>
                {huyendo && i === raro ? <Huida src={src} /> : <img src={src} alt="" />}
              </button>
            );
          })}
          {castigado && malo >= 0 && <span class="in-mal" style={sitioEn(malo, t.lado)} key={e.castigo}><i /></span>}
        </div>
      </div>
    </div>
  );
}

function Movil({ reto, ayuda, practica, partida, alTerminar, alMarcar, conexion }: PropsMovil<Reto, Jugada>) {
  return <Mesa reto={reto} ayuda={ayuda} practica={practica} partida={practica ? '' : partida} alTerminar={alTerminar} alMarcar={practica ? () => {} : alMarcar} conexion={conexion} />;
}

/* Una rueda de reconocimiento: cinco sospechosas iguales, todas con el mismo bigote. No da pistas. */
function Pantalla() {
  return (
    <div class="in-pantalla">
      <p class="in-letrero">¿Quién es el intruso?</p>
      <div class="in-rueda" aria-hidden="true">
        {[1, 2, 3, 4, 5].map((n) => (
          <div class="in-sospechosa" key={n}>
            <span><img src={imagen('gallina')} alt="" /><img class="in-postizo" src={BIGOTE} alt="" /></span>
            <b>{n}</b>
          </div>
        ))}
        <div class="in-lupa"><i /></div>
      </div>
    </div>
  );
}

/* Enseña qué hacer: el dedo toca el raro y este huye. Todo en CSS. */
function Demo() {
  return (
    <div class="in-demo" aria-hidden="true">
      <div class="in-muestra">
        {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
          <span class="in-celda" key={i} style={sitioEn(i, 3)}>
            {i === 5 ? (
              <>
                <span class="in-huye"><img src={imagen('gallina', 'reves')} alt="" /><img class="in-maleta" src={MALETA} alt="" /></span>
                <img class="in-bigote" src={BIGOTE} alt="" />
              </>
            ) : <img src={imagen('gallina')} alt="" />}
          </span>
        ))}
        <svg class="in-dedo" viewBox="0 0 60 80"><path d="M20 78C8 62 2 50 6 45s10 1 14 7V10c0-9 13-9 13 0v24c3-5 11-4 12 2 4-3 10-1 10 5v20c0 9-4 13-6 17z" fill="#ffd9b3" stroke={TINTA} stroke-width="4" stroke-linejoin="round" /></svg>
      </div>
    </div>
  );
}

export { intruso };
export const juego: Juego<Reto, Jugada> = { ...intruso, Movil, Pantalla, Demo };
