/* «La soga»: el botón del móvil se enciende y se tira de la cuerda sobre el charco. */
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { AYUDA, CADA, DURA, PESOS, TRAMO, TRAMOS, calendario, cerrados, juzga, marcha, media, soga, type Jugada, type Luz, type Reto, type Vivo } from './soga-reglas.ts';
import type { DelEquipo, Desenlace, Juego, JugadaDuelo, PropsMovil, PropsPantalla } from './tipos.ts';
import { recordado } from './guardado.ts';
import { sonar } from '../sonido/sonido.ts';
import { Feria } from '../feria.tsx';
import { Gradas } from './gradas.tsx';
import './soga.css';

const TINTA = '#17324d';

/* El pañuelo atado en medio de la cuerda. */
const Panuelo = () => (
  <svg class="so-panuelo" viewBox="0 0 60 70" aria-hidden="true">
    <path d="M8 20L52 20 40 64 31 46 20 62Z" fill="#f0476b" stroke={TINTA} stroke-width="5" stroke-linejoin="round" />
    <rect x="19" y="5" width="22" height="24" rx="9" fill="#f0476b" stroke={TINTA} stroke-width="5" />
    <circle cx="25" cy="42" r="3" fill="#fff8e6" /><circle cx="35" cy="36" r="3" fill="#fff8e6" />
  </svg>
);

/* ───── El móvil ───── */

/* Un puño agarrando la cuerda, centrado en (x, y). */
const Puno = ({ x, y, gira = 0 }: { x: number; y: number; gira?: number }) => (
  <g transform={`translate(${x} ${y}) rotate(${gira})`} fill="#ffd9b3" stroke={TINTA} stroke-width="5" stroke-linejoin="round">
    <rect x="-23" y="-24" width="46" height="48" rx="17" />
    <path d="M-9-23v25M7-23v25" fill="none" stroke-linecap="round" />
    <rect x="-17" y="5" width="30" height="15" rx="7" />
  </g>
);
const Cuerda = ({ d }: { d: string }) => (
  <g fill="none" stroke-linecap="round">
    <path d={d} stroke={TINTA} stroke-width="22" />
    <path d={d} stroke="#e9b568" stroke-width="13" />
    <path d={d} stroke="#b87a3a" stroke-width="13" stroke-dasharray="3 12" stroke-linecap="butt" />
  </g>
);

/* Lo que se ve dentro del botón en cada estado. */
const Dibujos = () => (
  <>
    <svg class="so-rayos" viewBox="-100 -100 200 200" aria-hidden="true">
      {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((a) => <path key={a} d="M-5-62L-11-98 11-98 5-62Z" fill="#fff8e6" transform={`rotate(${a})`} />)}
    </svg>
    <svg class="so-octogono" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <path d="M29 3H71L97 29V71L71 97H29L3 71V29Z" fill="#ffcf3f" stroke={TINTA} stroke-width="3" vector-effect="non-scaling-stroke" />
      <path d="M31 8H69L92 31V69L69 92H31L8 69V31Z" fill="none" stroke={TINTA} stroke-width="2" stroke-dasharray="6 4" />
    </svg>
    {/* Manos quietas en la cuerda. */}
    <svg class="so-mano so-m-espera" viewBox="0 0 220 110" aria-hidden="true">
      <Cuerda d="M8 55H212" />
      <Puno x={78} y={55} /><Puno x={142} y={55} />
    </svg>
    {/* Manos tirando: la cuerda tensa y las rayas del tirón. */}
    <svg class="so-mano so-m-ya" viewBox="0 0 220 110" aria-hidden="true">
      <Cuerda d="M8 78L212 34" />
      <Puno x={66} y={65} gira={-18} /><Puno x={124} y={53} gira={-18} />
      <path d="M160 70h34M168 86h30M152 100h24" stroke={TINTA} stroke-width="7" stroke-linecap="round" />
    </svg>
    {/* Alto: la palma abierta. */}
    <svg class="so-mano so-m-quieto" viewBox="0 0 220 110" aria-hidden="true">
      <path d="M92 104C78 88 68 74 72 69s11 0 17 8V28c0-10 13-10 13 0v24-36c0-10 13-10 13 0v36-31c0-10 13-10 13 0v33-22c0-10 13-10 13 0v48c0 16-8 24-14 24z" fill="#fff8e6" stroke={TINTA} stroke-width="5" stroke-linejoin="round" />
    </svg>
    {/* La cuerda se escapa de las manos. */}
    <svg class="so-mano so-m-resbala" viewBox="0 0 220 110" aria-hidden="true">
      <Cuerda d="M8 40C60 40 90 84 212 74" />
      <Puno x={52} y={80} gira={35} /><Puno x={170} y={30} gira={-40} />
      <path d="M96 28l-12-18M118 24V4M138 30l14-18" stroke="#fff8e6" stroke-width="7" stroke-linecap="round" />
    </svg>
    <b class="so-t-espera">Espera…</b>
    <b class="so-t-ya">¡TIRA!</b>
    <b class="so-t-quieto">¡Quieto!</b>
    <b class="so-t-resbala">¡Resbalas!</b>
  </>
);

interface Marcha { desde: number; toques: number[] }
type Estado = 'espera' | 'ya' | 'quieto' | 'resbala';

/* Una tanda en el móvil: con final la de verdad, sin él la práctica. */
function Movil({ reto, ayuda, practica, partida, alTerminar, alVivo, conexion }: PropsMovil<Reto, Jugada>) {
  const luces: Luz[] = useMemo(() => calendario(reto, ayuda, practica), []);
  const [tanda] = useState(() => {
    const caja = recordado<Marcha>(partida, () => ({ desde: Date.now(), toques: [] }));
    const inicio = performance.now() - Math.max(0, Date.now() - caja.valor.desde);
    const toques = caja.valor.toques;
    return {
      caja, toques, juicio: juzga(toques, luces, ayuda), bien: -1000,
      reloj: () => Math.max(performance.now() - inicio, Date.now() - caja.valor.desde),
    };
  });
  const [fin, setFin] = useState(false);
  const raiz = useRef<HTMLDivElement>(null);
  const boton = useRef<HTMLButtonElement>(null);
  const relleno = useRef<HTMLElement>(null);
  const barra = useRef<HTMLElement>(null);

  /* En vivo, pocos mensajes: lo último siempre acaba saliendo. */
  const envio = useRef({ cuando: -CADA, espera: 0, tira: false, k: 0 });
  const contar = () => {
    const e = envio.current;
    if (practica || e.espera) return;
    e.espera = window.setTimeout(() => {
      e.espera = 0;
      e.cuando = performance.now();
      e.k = cerrados(luces, tanda.reloj());
      alVivo({ tramos: tanda.juicio.tramos, k: e.k, tira: e.tira } satisfies Vivo);
      e.tira = false;
    }, Math.max(0, e.cuando + CADA - performance.now()));
  };

  /* El botón se cambia tocando solo sus atributos, sin repintar el componente. */
  useEffect(() => {
    let cuadro = 0, i = 0;
    const gira = () => {
      const t = tanda.reloj(), { usadas, libre, pierde } = tanda.juicio;
      while (i < luces.length && luces[i]!.fin <= t) i++;
      /* El encendido en marcha o el siguiente que aún se puede coger. */
      let j = i;
      while (j < luces.length && (usadas[j] || luces[j]!.ini < pierde)) j++;
      const l = luces[j];
      const estado: Estado = t < libre ? 'resbala' : l && j === i && t >= l.ini ? (l.falso ? 'quieto' : 'ya') : 'espera';
      const antes = j ? luces[j - 1]!.fin : 0;
      const lleno = estado === 'espera' && l && t < l.ini ? Math.max(0, Math.min(1, (t - antes) / (l.ini - antes))) : 0;
      const b = boton.current, r = raiz.current;
      if (b && b.getAttribute('data-e') !== estado) b.setAttribute('data-e', estado);
      if (b) b.classList.toggle('so-bien', estado === 'espera' && t - tanda.bien < 350);
      if (relleno.current) relleno.current.style.transform = `scaleY(${lleno})`;
      if (barra.current) barra.current.style.transform = `scaleX(${Math.min(1, t / DURA)})`;
      if (r) r.classList.toggle('so-rapido', !practica && t >= TRAMO && t < DURA && t % TRAMO < 900);
      if (!practica && cerrados(luces, t) > envio.current.k) { envio.current.k = cerrados(luces, t); contar(); }
      if (practica || t < DURA + AYUDA.gracia) cuadro = requestAnimationFrame(gira);
    };
    gira();
    return () => cancelAnimationFrame(cuadro);
  }, []);

  /* El final va por temporizador y, con el móvil bloqueado (los temporizadores se paran), al volver. */
  useEffect(() => {
    if (practica) return;
    let mandado = false;
    const acaba = () => {
      if (mandado || tanda.reloj() < DURA + AYUDA.gracia) return;
      mandado = true;
      setFin(true);
      alTerminar(tanda.toques.length ? { tramos: tanda.juicio.tramos } : null);
    };
    const espera = window.setTimeout(acaba, Math.max(0, DURA + AYUDA.gracia + 20 - tanda.reloj()));
    document.addEventListener('visibilitychange', acaba);
    window.addEventListener('pageshow', acaba);
    return () => {
      clearTimeout(espera);
      document.removeEventListener('visibilitychange', acaba);
      window.removeEventListener('pageshow', acaba);
    };
  }, []);

  /* Al volver la conexión, o al recargar, se reenvía lo que lleva. */
  useEffect(() => { if (tanda.toques.length) contar(); }, [conexion]);
  useEffect(() => () => clearTimeout(envio.current.espera), []);

  const toque = () => {
    const t = Math.round(tanda.reloj());
    if (fin || (!practica && t > DURA + AYUDA.gracia)) return;
    tanda.toques.push(t);
    tanda.caja.cambiar({ desde: tanda.caja.valor.desde, toques: tanda.toques });
    tanda.juicio = juzga(tanda.toques, luces, ayuda);
    const vale = tanda.juicio.golpes[tanda.juicio.golpes.length - 1]!;
    if (vale > 0) { tanda.bien = t; envio.current.tira = true; navigator.vibrate?.(30); }
    contar();
  };

  return (
    <div class={`so-movil${practica ? ' so-practica' : ''}`} ref={raiz}
      /* Un solo dedo. iOS 12 no tiene PointerEvent. */
      {...('PointerEvent' in window
        ? { onPointerDown: (e: PointerEvent) => { if (e.isPrimary !== false) toque(); } }
        : { onTouchStart: (e: TouchEvent) => { if (e.touches.length < 2) toque(); } })}>
      {!practica && (
        <div class="so-tiempo">
          <i ref={barra} />
          {[1, 2, 3, 4].map((k) => <s key={k} style={{ left: `${(100 * k) / TRAMOS}%` }} />)}
          <em>¡Más rápido!</em>
        </div>
      )}
      <button type="button" class="so-boton" data-e="espera" ref={boton} aria-label="Tirar" onClick={(e) => { if (e.detail === 0) toque(); /* con teclado */ }}>
        <span class="so-cara">
          <i class="so-lleno" ref={relleno} />
          <Dibujos />
        </span>
        <span class="so-pum">¡Bien!</span>
      </button>
      <p class="so-nota">{fin ? '¡Tiempo!' : 'Toca cuando se encienda'}</p>
    </div>
  );
}

/* ───── La tele ───── */

/* En vmin: lo que mide cada personaje, lo lejos que está del centro y hasta dónde se corre la
   cuerda, según cuántos son por lado. De pie el ancho manda. */
const APAISADA = [{ c: 40, d: [36], tope: 21 }, { c: 34, d: [29, 49], tope: 15 }];
const DE_PIE = [{ c: 34, d: [25], tope: 8 }, { c: 26, d: [17, 31], tope: 6 }];
/* La cuerda entera son todos los tramos. */
const MUESCAS = PESOS.reduce((a, b) => a + b, 0);

function medidas(equipos: [DelEquipo[], DelEquipo[]]) {
  const dos = equipos[0].length > 1 || equipos[1].length > 1 ? 1 : 0;
  const w = window.innerWidth, h = window.innerHeight;
  /* En una pantalla casi cuadrada (4:3) todo encoge para que quepa. */
  const k = w > h ? Math.min(1, w / h / 1.7) : 1;
  const m = (w > h ? APAISADA : DE_PIE)[dos]!;
  return { c: m.c * k, d: m.d.map((d) => d * k), tope: m.tope * k };
}

const vmin = (n: number) => `${n}vmin`;

/** La plaza con los dos equipos y la cuerda. `x`: cuánto se ha ido hacia un lado; `cae`: el equipo al agua. */
function Campo({ equipos, x, cae, tirones }: { equipos: [DelEquipo[], DelEquipo[]]; x: number; cae?: 0 | 1; tirones?: Record<string, number> }) {
  const { c, d: sitios, tope } = medidas(equipos);
  const quienes = equipos.map((equipo, e) => equipo.slice(0, 2).map((j, i) => {
    const lado = e ? 1 : -1, d = sitios[i] ?? sitios[0]!;
    return { j, e, i, lado, d };
  }));
  const todos = quienes[0]!.concat(quienes[1]!);
  return (
    <div class="so-campo" style={{ '--c': vmin(c) }}>
      <Feria />
      <i class="so-nube so-nube0" /><i class="so-nube so-nube1" />
      <Gradas clase="so-gradas" />
      <div class="so-pradera" />
      <div class="so-linea">
        <svg class="so-charco" viewBox="0 0 400 140" preserveAspectRatio="none" aria-hidden="true">
          <path d="M14 70C8 24 90 28 130 16S250 4 296 22 396 34 386 78 320 116 272 126 150 138 100 120 20 116 14 70Z" fill="#8a5a2b" stroke={TINTA} stroke-width="5" />
          <path d="M38 70C40 42 100 42 140 34S250 24 290 40 370 50 362 76 304 100 262 112 160 120 116 106 38 98 38 70Z" fill="#2aa6c4" />
          <path d="M62 66C76 48 130 46 170 42S270 40 308 52 344 68 330 76 270 78 220 74 110 90 62 66Z" fill="#6fd6ea" />
          <g class="so-brillo" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round">
            <path d="M92 60q30-12 70-12M252 96q30-2 52-14" /><path d="M180 50h6M76 72h4" />
          </g>
        </svg>
        {/* Las muescas del suelo: el nudo dice por dónde va. */}
        {Array.from({ length: MUESCAS * 2 + 1 }, (_, i) => i - MUESCAS).map((n) => (
          <i key={n} class={`so-muesca${n ? (n < 0 ? ' so-e0' : ' so-e1') : ' so-centro'}`} style={{ marginLeft: vmin((n * tope) / MUESCAS) }} />
        ))}
        <div class="so-tiro" style={{ transform: `translateX(${x}vmin)` }}>
          {todos.map(({ j, e, i, lado, d }) => {
            const cayendo = cae === e;
            /* El que cae acaba en medio del charco, esté donde esté la cuerda. */
            const a = cayendo ? lado * (i * 15 + 2) - x - lado * d : 0;
            const n = tirones?.[j.id] ?? 0;
            return (
              <div key={j.id} class={`so-tirador so-e${e} so-i${i}${cayendo ? ' so-cae' : ''}${cae !== undefined && !cayendo ? ' so-gana' : ''}`}
                style={{ marginLeft: vmin(lado * d - c / 2), transform: `translateX(${a}vmin)` }}>
                <i class="so-surco" /><i class="so-polvo" /><i class="so-polvo so-polvo2" />
                <div class="so-brinco">
                  <div class={n ? `so-tiron${n % 2}` : 'so-quieto'}>
                    <div class="so-forcejeo"><div class="so-cuerpo"><img src={j.imagen} alt="" /></div></div>
                  </div>
                </div>
              </div>
            );
          })}
          <div class="so-soga" />
          <div class="so-nudo"><Panuelo /></div>
          {/* Los puños, aparte: van por delante de la cuerda. */}
          {todos.map(({ j, e, lado, d }) => cae !== e && <i key={j.id} class="so-manos" style={{ marginLeft: vmin(lado * (d - c * 0.09)) }} />)}
          {todos.map(({ j, e, i, lado, d }) => cae !== e && (
            <b key={j.id} class={`so-nombre so-e${e} so-i${i}`} style={{ marginLeft: vmin(lado * d) }}>{j.nombre}</b>
          ))}
        </div>
        {cae !== undefined && (
          <>
            {/* El borde de delante del charco tapa a quien se ha caído. */}
            <svg class="so-charco so-borde" viewBox="0 0 400 140" preserveAspectRatio="none" aria-hidden="true">
              <path d="M38 78C48 100 84 90 120 104S220 116 262 108 350 100 362 78C394 92 340 120 272 128S150 138 100 120 24 100 38 78Z" fill="#8a5a2b" stroke={TINTA} stroke-width="3" />
            </svg>
            <div class="so-salpica" aria-hidden="true">
              {[-22, -14, -7, 0, 7, 14, 21].map((dx, i) => <i key={dx} style={{ left: `${dx}vmin`, animationDelay: `${0.75 + (i % 3) * 0.07}s` }}><b /></i>)}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

/** Una banderita por tramo, del color de quien se lo llevó. */
function Banderas({ ganan, ahora }: { ganan: (0 | 1 | null)[]; ahora?: number }) {
  return (
    <div class="so-banderas">
      {PESOS.map((peso, k) => (
        <svg key={k} class={`so-bandera${k === ahora ? ' so-ahora' : ''}`} viewBox="0 0 60 70" aria-hidden="true">
          <path d="M9 4V67" stroke={TINTA} stroke-width="6" stroke-linecap="round" />
          <path d="M12 8Q26 2 36 10T56 10V42Q46 48 36 42T12 40Z" fill={k >= ganan.length ? '#fff8e6' : ganan[k] === 0 ? '#f0476b' : ganan[k] === 1 ? '#2f6fed' : '#9aa7b4'} stroke={TINTA} stroke-width="5" stroke-linejoin="round" />
          {peso > 1 && <text x="34" y="35" text-anchor="middle" font-size="26" font-family="'Titan One', sans-serif" fill={k < ganan.length ? '#fff8e6' : TINTA}>×2</text>}
        </svg>
      ))}
    </div>
  );
}

/* Lo que se espera, pasado el tramo, a quien no lo cuenta (móvil bloqueado). */
const MARGEN_TELE = 1200;

function Pantalla({ vivo, equipos }: PropsPantalla<Reto>) {
  const dos: [DelEquipo[], DelEquipo[]] = equipos ?? [[], []];
  const [estado, setEstado] = useState(() => ({ t: {} as Record<string, number[]>, k: {} as Record<string, number>, n: {} as Record<string, number> }));
  const [pasados, setPasados] = useState(0);
  useEffect(() => vivo((d, id) => {
    const m = d as Vivo;
    setEstado((s) => ({ t: { ...s.t, [id]: m.tramos }, k: { ...s.k, [id]: m.k }, n: m.tira ? { ...s.n, [id]: (s.n[id] ?? 0) + 1 } : s.n }));
  }), []);
  useEffect(() => {
    const desde = Date.now();
    const reloj = window.setInterval(() => setPasados(Math.max(0, Math.min(TRAMOS, Math.floor((Date.now() - desde - MARGEN_TELE) / TRAMO)))), 200);
    return () => clearInterval(reloj);
  }, []);
  /* Un tramo se cierra cuando lo han cerrado todos, o por el reloj. */
  const todos = dos[0].concat(dos[1]);
  const listos = todos.length ? todos.reduce((a, j) => Math.min(a, estado.k[j.id] ?? 0), TRAMOS) : 0;
  const n = Math.max(listos, pasados);
  const suyos = (e: 0 | 1) => dos[e].map((j) => estado.t[j.id] ?? []);
  const { ganan, pos } = marcha([suyos(0), suyos(1)], n);
  /* Mientras dura el tramo, la cuerda se mueve un poco hacia quien va ganando. */
  const va = (e: 0 | 1) => media(suyos(e).map((t) => t[n] ?? 0));
  const vivo01 = n < TRAMOS ? Math.max(-0.7, Math.min(0.7, (va(1) - va(0)) / 25)) : 0;
  const { tope } = medidas(dos);
  useEffect(() => { if (n) sonar('cambio', { volumen: 0.5 }); }, [n]);
  const ultimo = n ? ganan[n - 1] : null;
  return (
    <div class="so-pantalla">
      <Campo equipos={dos} x={((pos + vivo01) * tope) / MUESCAS} tirones={estado.n} />
      <Banderas ganan={ganan} ahora={n} />
      {n > 0 && (
        <p key={n} class={`so-cartel${ultimo === null ? '' : ` so-e${ultimo}`}`}>
          {ultimo === null || ultimo === undefined ? '¡Tramo empatado!' : `¡Tramo para ${dos[ultimo].map((j) => j.nombre).join(' y ')}!`}
        </p>
      )}
    </div>
  );
}

function Revelado({ jugadas, desenlace }: { reto: Reto; jugadas: (JugadaDuelo<Jugada> & { nombre: string; imagen: string })[]; desenlace: Desenlace }) {
  const de = (e: 0 | 1) => jugadas.filter((j) => !j.fuera && j.papel.equipo === e).sort((a, b) => a.papel.indice - b.papel.indice);
  const dos: [DelEquipo[], DelEquipo[]] = [de(0), de(1)];
  const { ganan, pos } = marcha([de(0).map((j) => j.jugada?.tramos ?? []), de(1).map((j) => j.jugada?.tramos ?? [])]);
  const pierde = desenlace.gana === 0 ? 1 : 0;
  /* Primero, como quedó la cuerda; luego el último tirón y al agua. */
  const [paso, setPaso] = useState(0);
  useEffect(() => {
    const tiron = window.setTimeout(() => setPaso(1), 500);
    const agua = window.setTimeout(() => sonar('pierde'), 1200);
    return () => { clearTimeout(tiron); clearTimeout(agua); };
  }, []);
  const { tope } = medidas(dos);
  /* A medias, para que el último tirón no saque a nadie de la tele. */
  const x = ((pos / MUESCAS) * tope) / 2 + (paso ? (desenlace.gana ? tope / 3 : -tope / 3) : 0);
  return (
    <div class="so-pantalla">
      <Campo equipos={dos} x={x} cae={paso ? pierde : undefined} />
      <Banderas ganan={ganan} />
    </div>
  );
}

/* Enseña qué hacer: el botón se llena, se enciende y el dedo toca; tocar apagado, no. Todo en CSS. */
const Dedo = () => (
  <svg class="so-dedo" viewBox="0 0 60 80"><path d="M20 78C8 62 2 50 6 45s10 1 14 7V10c0-9 13-9 13 0v24c3-5 11-4 12 2 4-3 10-1 10 5v20c0 9-4 13-6 17z" fill="#ffd9b3" stroke={TINTA} stroke-width="4" stroke-linejoin="round" /></svg>
);

function Demo() {
  return (
    <div class="so-demo" aria-hidden="true">
      <div class="so-demo-botones">
        <div class="so-demo-si"><i class="so-demo-apagado"><u /></i><i class="so-demo-verde">¡TIRA!</i><Dedo /></div>
        <div class="so-demo-no"><i class="so-demo-apagado" /><i class="so-demo-rojo">✗</i><Dedo /></div>
      </div>
      <div class="so-demo-cuerda"><div><div class="so-soga" /><div class="so-nudo"><Panuelo /></div></div></div>
    </div>
  );
}

export const juego: Juego<Reto, Jugada> = { ...soga, sinTerminar: 'No ha tirado', Movil, Pantalla, Revelado, Demo };
