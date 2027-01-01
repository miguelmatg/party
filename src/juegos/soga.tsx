/* «La soga»: tocar cuando el aro se cierra y tirar de la cuerda sobre el charco. */
import { useEffect, useRef, useState } from 'preact/hooks';
import { CADA, DURA, MARGEN_AYUDA, RETARDO, fuerza, juzga, media, pulso, soga, type Jugada, type Reto, type Vivo } from './soga-reglas.ts';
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

interface Marcha { desde: number; toques: number[] }

/* Una tanda en el móvil: con final la de verdad, sin él la práctica. */
function Movil({ ayuda, practica, partida, alTerminar, alVivo, conexion }: PropsMovil<Reto, Jugada>) {
  const [tanda] = useState(() => {
    const caja = recordado<Marcha>(partida, () => ({ desde: Date.now(), toques: [] }));
    const inicio = performance.now() - Math.max(0, Date.now() - caja.valor.desde);
    return { caja, toques: caja.valor.toques, reloj: () => Math.max(performance.now() - inicio, Date.now() - caja.valor.desde) };
  });
  const [ultimo, setUltimo] = useState<{ n: number; tira: boolean } | null>(null);
  const [fin, setFin] = useState(false);
  const aro = useRef<HTMLDivElement>(null);
  const diana = useRef<HTMLDivElement>(null);
  const barra = useRef<HTMLElement>(null);
  const puesto = practica ? 0 : fuerza(tanda.toques, ayuda);

  /* El aro se mueve solo tocando su transform, sin repintar el componente. */
  useEffect(() => {
    let cuadro = 0, k = 1, golpe = 0;
    const gira = () => {
      const t = tanda.reloj();
      if (!practica && t >= DURA) return;
      while (pulso(k) < t - 90) k++;
      const desde = k > 1 ? pulso(k - 1) : 0;
      const falta = Math.max(0, pulso(k) - t) / (pulso(k) - desde);
      if (aro.current) aro.current.style.transform = `scale(${1 + Math.min(1, falta) * (practica ? 0.7 : 0.35)})`;
      if (diana.current) diana.current.style.transform = `scale(${falta === 0 ? 1.08 : 1})`;
      if (barra.current) barra.current.style.transform = `scaleX(${1 - t / DURA})`;
      /* Un golpe suave en cada pulso. */
      if (golpe < k && t >= pulso(k)) {
        golpe = k;
        if (t - pulso(k) < 90) navigator.vibrate?.(15);
      }
      cuadro = requestAnimationFrame(gira);
    };
    gira();
    return () => cancelAnimationFrame(cuadro);
  }, []);

  /* El final va por temporizador y, con el móvil bloqueado (los temporizadores se paran), al volver. */
  useEffect(() => {
    if (practica) return;
    let mandado = false;
    const acaba = () => {
      if (mandado || tanda.reloj() < DURA + MARGEN_AYUDA) return;
      mandado = true;
      setFin(true);
      alTerminar(tanda.toques.length ? { fuerza: fuerza(tanda.toques, ayuda) } : null);
    };
    const espera = window.setTimeout(acaba, Math.max(0, DURA + MARGEN_AYUDA + 20 - tanda.reloj()));
    document.addEventListener('visibilitychange', acaba);
    window.addEventListener('pageshow', acaba);
    return () => {
      clearTimeout(espera);
      document.removeEventListener('visibilitychange', acaba);
      window.removeEventListener('pageshow', acaba);
    };
  }, []);

  /* En vivo, como mucho cinco por segundo: lo último siempre acaba saliendo. */
  const envio = useRef({ cuando: -CADA, espera: 0, tira: true });
  const contar = () => {
    const e = envio.current;
    if (practica || e.espera) return;
    e.espera = window.setTimeout(() => {
      e.espera = 0;
      e.cuando = performance.now();
      alVivo({ f: fuerza(tanda.toques, ayuda), tira: e.tira } satisfies Vivo);
    }, Math.max(0, e.cuando + CADA - performance.now()));
  };
  /* Al volver la conexión, o al recargar, se reenvía lo que lleva. */
  useEffect(() => { if (tanda.toques.length) contar(); }, [conexion]);
  useEffect(() => () => clearTimeout(envio.current.espera), []);

  const toque = () => {
    const t = tanda.reloj() - RETARDO;
    if (fin || (!practica && t > DURA)) return;
    /* En la práctica solo importan los últimos. */
    if (practica && tanda.toques.length > 8) tanda.toques.shift();
    tanda.toques.push(Math.round(t));
    tanda.caja.cambiar({ desde: tanda.caja.valor.desde, toques: tanda.toques });
    const { golpes } = juzga(tanda.toques, ayuda);
    const tira = golpes[golpes.length - 1]! > 0;
    envio.current.tira = tira;
    setUltimo((u) => ({ n: (u?.n ?? 0) + 1, tira }));
    contar();
  };

  return (
    <div class={`so-movil${practica ? ' so-practica' : ''}${ayuda ? ' so-ayuda' : ''}`}
      /* iOS 12 no tiene PointerEvent. */
      {...('PointerEvent' in window ? { onPointerDown: toque } : { onTouchStart: toque })}>
      {!practica && (
        <>
          <div class="so-tiempo"><i ref={barra} /></div>
          {/* El pañuelo avanza según la fuerza que lleva. */}
          <div class="so-medidor" role="img" aria-label={`Fuerza ${puesto}`}>
            {/* Dos clases iguales para repetir el tirón en cada toque. */}
            <div class={ultimo ? `so-jala${ultimo.n % 2}${ultimo.tira ? '' : ' so-flojo'}` : ''}><i class="so-cuerda" /></div>
            <div class="so-marca" style={{ transform: `translateX(${puesto}%)` }}><Panuelo /></div>
          </div>
        </>
      )}
      <button type="button" class="so-boton" aria-label="Tirar" onClick={(e) => { if (e.detail === 0) toque(); /* con teclado */ }}>
        <div class="so-diana" ref={diana} />
        <div class="so-aro" ref={aro} />
        {ultimo && <i key={ultimo.n} class={`so-onda${ultimo.tira ? '' : ' so-mal'}`} />}
        <b>¡Tira!</b>
      </button>
      <p class={`so-nota${ultimo && !ultimo.tira ? ' so-mal' : ''}`} key={ultimo?.n}>
        {fin ? '¡Tiempo!' : ultimo ? (ultimo.tira ? '¡Bien!' : 'Resbala') : 'Toca al cerrarse el aro'}
      </p>
    </div>
  );
}

/* ───── La tele ───── */

/* En vmin: lo que mide cada personaje, lo lejos que está del centro y hasta dónde se corre la
   cuerda, según cuántos son por lado. De pie el ancho manda. */
const APAISADA = [{ c: 40, d: [34], tope: 13 }, { c: 35, d: [28, 49], tope: 11 }];
const DE_PIE = [{ c: 40, d: [29], tope: 6 }, { c: 29, d: [20, 33], tope: 3 }];

function medidas(equipos: [DelEquipo[], DelEquipo[]]) {
  const dos = equipos[0].length > 1 || equipos[1].length > 1 ? 1 : 0;
  const w = window.innerWidth, h = window.innerHeight;
  /* En una pantalla casi cuadrada (4:3) todo encoge para que quepa. */
  const k = w > h ? Math.min(1, w / h / 1.7) : 1;
  const m = (w > h ? APAISADA : DE_PIE)[dos]!;
  return { c: m.c * k, d: m.d.map((d) => d * k), tope: m.tope * k };
}

/* Cuánto se mueve la cuerda: hacia la izquierda si gana el equipo 0. */
const corrida = (f0: number, f1: number, tope: number) => Math.max(-tope, Math.min(tope, (f1 - f0) * 0.4));

const vmin = (n: number) => `${n}vmin`;

/** La plaza con los dos equipos y la cuerda. `x`: cuánto se ha ido hacia un lado; `cae`: el equipo al agua. */
function Campo({ equipos, x, cae, tirones }: { equipos: [DelEquipo[], DelEquipo[]]; x: number; cae?: 0 | 1; tirones?: Record<string, number> }) {
  const { c, d: sitios } = medidas(equipos);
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

function Pantalla({ vivo, equipos }: PropsPantalla<Reto>) {
  const dos: [DelEquipo[], DelEquipo[]] = equipos ?? [[], []];
  const [estado, setEstado] = useState(() => ({ f: {} as Record<string, number>, n: {} as Record<string, number> }));
  useEffect(() => vivo((d, id) => {
    const m = d as Vivo;
    setEstado((s) => ({ f: { ...s.f, [id]: m.f }, n: m.tira ? { ...s.n, [id]: (s.n[id] ?? 0) + 1 } : s.n }));
  }), []);
  const de = (e: DelEquipo[]) => media(e.map((j) => estado.f[j.id] ?? 0));
  const x = corrida(de(dos[0]), de(dos[1]), medidas(dos).tope);
  /* Suena cuando cambia quién va ganando. */
  const delante = Math.abs(x) < 1 ? 0 : Math.sign(x);
  useEffect(() => { if (delante) sonar('cambio', { volumen: 0.5 }); }, [delante]);
  return (
    <div class="so-pantalla">
      <Campo equipos={dos} x={x} tirones={estado.n} />
      <div class="so-reloj"><i style={{ animationDuration: `${DURA}ms` }} /></div>
    </div>
  );
}

function Revelado({ jugadas, desenlace }: { reto: Reto; jugadas: (JugadaDuelo<Jugada> & { nombre: string; imagen: string })[]; desenlace: Desenlace }) {
  const de = (e: 0 | 1) => jugadas.filter((j) => !j.fuera && j.papel.equipo === e).sort((a, b) => a.papel.indice - b.papel.indice);
  const dos: [DelEquipo[], DelEquipo[]] = [de(0), de(1)];
  const fuerzas = (e: 0 | 1) => media(de(e).map((j) => j.jugada?.fuerza ?? 0));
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
  const x = corrida(fuerzas(0), fuerzas(1), tope) / 2 + (paso ? (desenlace.gana ? tope / 2 : -tope / 2) : 0);
  return (
    <div class="so-pantalla">
      <Campo equipos={dos} x={x} cae={paso ? pierde : undefined} />
    </div>
  );
}

/* Enseña qué hacer: el aro se cierra, el dedo toca y la cuerda da un tirón. Todo en CSS. */
function Demo() {
  return (
    <div class="so-demo" aria-hidden="true">
      <div class="so-demo-aro">
        <div class="so-diana" /><div class="so-aro" />
        <svg viewBox="0 0 60 80"><path d="M20 78C8 62 2 50 6 45s10 1 14 7V10c0-9 13-9 13 0v24c3-5 11-4 12 2 4-3 10-1 10 5v20c0 9-4 13-6 17z" fill="#ffd9b3" stroke={TINTA} stroke-width="4" stroke-linejoin="round" /></svg>
      </div>
      <div class="so-demo-cuerda"><div><div class="so-soga" /><div class="so-nudo"><Panuelo /></div></div></div>
    </div>
  );
}

export const juego: Juego<Reto, Jugada> = { ...soga, sinTerminar: 'No ha tirado', Movil, Pantalla, Revelado, Demo };
