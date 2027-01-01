import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { rebano as puro, recorridos, medidas, opciones, buenas, PASAN, CONTESTAR, RECARGO, type Jugada, type Reto } from './rebano-reglas.ts';
import { recordado } from './guardado.ts';
import type { Juego, PropsMovil, PropsPantalla } from './tipos.ts';
import { sonar } from '../sonido/sonido.ts';
import './rebano.css';

export { puro as rebano };

const dato = (svg: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

/* Una oveja mirando a la derecha. Los rizos se pintan dos veces: primero con contorno y encima sin él. */
function dibujo(lana: string, luz: string, sombra: string, cara: string, oreja: string) {
  const rizos = '<circle cx="30" cy="48" r="17"/><circle cx="43" cy="33" r="17"/><circle cx="62" cy="31" r="18"/><circle cx="77" cy="42" r="16"/><circle cx="72" cy="57" r="17"/><circle cx="52" cy="61" r="18"/><circle cx="36" cy="58" r="16"/><ellipse cx="54" cy="47" rx="28" ry="20"/>';
  const pata = (x: number) => `<path d="M${x} 66v19" stroke="#17324d" stroke-width="10" stroke-linecap="round"/><path d="M${x} 68v17" stroke="${cara}" stroke-width="4" stroke-linecap="round"/><path d="M${x - 5} 85h10v5h-10z" fill="#17324d" stroke="#17324d" stroke-width="2" stroke-linejoin="round"/>`;
  return dato(`<svg xmlns="http://www.w3.org/2000/svg" width="240" height="192" viewBox="0 0 120 96">
<defs><radialGradient id="l" gradientUnits="userSpaceOnUse" cx="46" cy="27" r="55"><stop offset="0" stop-color="${luz}"/><stop offset=".55" stop-color="${lana}"/><stop offset="1" stop-color="${sombra}"/></radialGradient></defs>
<ellipse cx="56" cy="90" rx="42" ry="5" fill="#17324d" opacity=".25"/>
${pata(35)}${pata(48)}${pata(66)}${pata(78)}
<g fill="url(#l)" stroke="#17324d" stroke-width="6">${rizos}<circle cx="14" cy="45" r="7"/></g>
<g fill="url(#l)">${rizos}</g>
<g stroke="#17324d" stroke-width="3" stroke-linejoin="round">
<path d="M83 33c-9-9-17-5-15 1s9 8 16 5z" fill="${cara}"/>
<path d="M82 31c2-8 11-12 18-9 8 3 17 18 16 28-1 9-11 12-18 8-9-5-18-16-16-27z" fill="${cara}"/>
<path d="M81 34c-4-9 3-14 9-11 2-6 12-5 13 1 5 1 6 8 1 10-5-2-9 1-13-1-3 2-7 3-10 1z" fill="url(#l)"/>
<path d="M104 34c10-6 16-1 14 3s-9 7-15 3z" fill="${cara}"/></g>
<path d="M108 37c3-2 6-2 7-1" fill="none" stroke="${oreja}" stroke-width="3" stroke-linecap="round"/>
<circle cx="97" cy="40" r="4.6" fill="#fff"/><circle cx="98.4" cy="40.6" r="2.8" fill="#17324d"/>
<path d="M105 53q4 3 8 0" fill="none" stroke="#17324d" stroke-width="2.4" stroke-linecap="round"/></svg>`);
}
const BLANCA = dibujo('#f6f1e4', '#ffffff', '#cfc4ae', '#e9bd93', '#c9805f');
const NEGRA = dibujo('#353a4f', '#6d7590', '#1c2033', '#262a3b', '#c9607a');

/** El prado con las ovejas pasando, cada una con su trote. */
function Campo({ reto, dura }: { reto: Reto; dura: number }) {
  const caja = useRef<HTMLDivElement>(null);
  const ovejas = useMemo(() => recorridos(reto, dura), [reto.semilla, reto.n, dura]);
  useLayoutEffect(() => {
    const el = caja.current!;
    const ancho = el.offsetWidth, alto = el.offsetHeight;
    const marchas = ovejas.map((o, i) => {
      const m = medidas(o, ancho, alto);
      const hijo = el.children[i] as HTMLElement;
      hijo.style.width = `${m.w}px`;
      hijo.style.height = `${m.h}px`;
      const en = (x: number) => ({ transform: `translate3d(${x}px, ${m.arriba}px, 0)` });
      return hijo.animate([en(m.de), en(m.a)], { delay: o.entra, duration: o.tarda, fill: 'both' });
    });
    return () => marchas.forEach((a) => a.cancel());
  }, [ovejas]);
  return (
    <div class="rb-campo" ref={caja} aria-hidden="true">
      {ovejas.map((o, i) => (
        <div class="rb-oveja" key={i}>
          <span class={o.lado < 0 ? 'rb-vuelta' : ''}>
            <img src={o.negra ? NEGRA : BLANCA} alt="" style={{ animationDelay: `-${(i % 7) * 0.09}s` }} />
          </span>
        </div>
      ))}
    </div>
  );
}

const pregunta = (reto: Reto) => (reto.negras ? '¿Cuántas negras?' : '¿Cuántas eran?');

/* El teclado, o con ayuda tres números para elegir. */
function Respuesta({ reto, ayuda, alDecir }: { reto: Reto; ayuda: boolean; alDecir(n: number): void }) {
  const [v, setV] = useState('');
  if (ayuda) {
    return (
      <div class="rb-respuesta">
        <p class="rb-pregunta">{pregunta(reto)}</p>
        <div class="rb-opciones">
          {opciones(reto).map((n) => <button type="button" class="rb-tecla" key={n} onClick={() => alDecir(n)}>{n}</button>)}
        </div>
      </div>
    );
  }
  const pon = (d: number) => setV((antes) => (antes === '0' || antes === '' ? `${d}` : antes.length < 2 ? antes + d : antes));
  return (
    <div class="rb-respuesta">
      <p class="rb-pregunta">{pregunta(reto)} <output>{v}</output></p>
      <div class="rb-teclado">
        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => <button type="button" class="rb-tecla" key={d} onClick={() => pon(d)}>{d}</button>)}
        <button type="button" class="rb-tecla rb-borra" aria-label="Borrar" onClick={() => setV((a) => a.slice(0, -1))}>⌫</button>
        <button type="button" class="rb-tecla" onClick={() => pon(0)}>0</button>
        <button type="button" class="rb-tecla rb-eso" disabled={!v} onClick={() => alDecir(Number(v))}>Eso es</button>
      </div>
    </div>
  );
}

function Icono({ reto }: { reto: Reto }) {
  return <img class="rb-icono" src={reto.negras ? NEGRA : BLANCA} alt="" />;
}

/* En la práctica el rebaño es pequeño y pasa por el propio móvil. */
const PASAN_PRACTICA = 6000;

function Practica({ reto, ayuda }: { reto: Reto; ayuda: boolean }) {
  const [fase, setFase] = useState<'quieto' | 'pasa' | 'contesta' | 'dicho'>('quieto');
  const [chico, setChico] = useState(reto);
  const [dicho, setDicho] = useState(0);
  useEffect(() => {
    if (fase !== 'pasa') return;
    const t = window.setTimeout(() => setFase('contesta'), PASAN_PRACTICA);
    return () => clearTimeout(t);
  }, [fase]);
  const ver = () => {
    const n = 3 + Math.floor(Math.random() * 4);
    setChico({ n, semilla: Math.floor(Math.random() * 1e9), negras: reto.negras ? 1 + Math.floor(Math.random() * (n - 1)) : 0 });
    setFase('pasa');
  };
  const bien = dicho === buenas(chico);
  return (
    <div class="rb-movil rb-practica">
      {fase === 'pasa' && <div class="rb-pradito"><Campo reto={chico} dura={PASAN_PRACTICA} /></div>}
      {fase === 'contesta' && <Respuesta reto={chico} ayuda={ayuda} alDecir={(n) => { setDicho(n); setFase('dicho'); }} />}
      {(fase === 'quieto' || fase === 'dicho') && (
        <div class="rb-cartel">
          <Icono reto={reto} />
          <p class="rb-grande">{fase === 'quieto' ? (reto.negras ? 'Cuenta las negras' : 'Cuenta las ovejas') : bien ? `¡Las ${dicho}!` : `Has dicho ${dicho}, eran ${buenas(chico)}`}</p>
          <button type="button" class="rb-ver" onClick={ver}>{fase === 'quieto' ? 'Probar' : 'Otra vez'}</button>
        </div>
      )}
    </div>
  );
}

interface Guardado { desde: number; jugada?: Jugada | null }

function Jugando({ reto, ayuda, partida, alTerminar }: PropsMovil<Reto, Jugada>) {
  const [memoria] = useState(() => recordado<Guardado>(partida, () => ({ desde: Date.now() })));
  const { desde } = memoria.valor;
  const [jugada, setJugada] = useState(memoria.valor.jugada);
  const [pasado, setPasado] = useState(() => Date.now() - desde >= PASAN);
  const avisado = useRef(false);

  const acabar = (j: Jugada | null) => {
    if (avisado.current) return;
    avisado.current = true;
    memoria.cambiar({ desde, jugada: j });
    setJugada(j);
    alTerminar(j);
  };

  useEffect(() => {
    /* Recargado tras contestar: se vuelve a mandar lo mismo. */
    if (jugada !== undefined) { acabar(jugada); return; }
    const salen = window.setTimeout(() => setPasado(true), Math.max(0, desde + PASAN - Date.now()));
    const tope = window.setTimeout(() => acabar(null), Math.max(0, desde + PASAN + CONTESTAR - Date.now()));
    return () => { clearTimeout(salen); clearTimeout(tope); };
  }, []);

  if (jugada === undefined && pasado) {
    return (
      <div class="rb-movil rb-contesta">
        <Respuesta reto={reto} ayuda={ayuda} alDecir={(n) => acabar({ n, ms: Math.min(CONTESTAR, Math.max(0, Date.now() - desde - PASAN)) + (ayuda ? RECARGO : 0) })} />
      </div>
    );
  }
  return (
    <div class="rb-movil rb-espera">
      <div class="rb-cartel">
        <Icono reto={reto} />
        <p class="rb-grande">{jugada === undefined ? 'Mira la pantalla' : jugada ? `Has dicho ${jugada.n}` : 'Se ha acabado el tiempo'}</p>
        {jugada === undefined && reto.negras > 0 && <p class="rb-solo">Cuenta solo las negras</p>}
      </div>
    </div>
  );
}

function Movil(p: PropsMovil<Reto, Jugada>) {
  return p.practica ? <Practica reto={p.reto} ayuda={p.ayuda} /> : <Jugando {...p} />;
}

function Pantalla({ reto }: PropsPantalla<Reto>) {
  const [pasado, setPasado] = useState(false);
  useEffect(() => {
    const t = window.setTimeout(() => setPasado(true), PASAN);
    return () => clearTimeout(t);
  }, []);
  /* Una oveja de vez en cuando, mientras pasan. */
  useEffect(() => {
    if (pasado) return;
    let t = 0;
    const balar = (ms: number) => {
      t = window.setTimeout(() => {
        sonar('oveja', { tono: 0.85 + Math.random() * 0.35, volumen: 0.7 });
        balar(1500 + Math.random() * 2000);
      }, ms);
    };
    balar(700);
    return () => clearTimeout(t);
  }, [pasado]);
  return (
    <div class="rb-pantalla">
      <div class="rb-fondo" />
      <p class="rb-letrero">{reto.negras ? 'Cuenta solo las negras' : 'Cuenta las ovejas'}</p>
      {pasado ? <div class="rb-final"><p><Icono reto={reto} />{pregunta(reto)}</p></div> : <Campo reto={reto} dura={PASAN} />}
    </div>
  );
}

/* Enseña qué hacer: pasan unas ovejas por la tele y luego se dice el número en el móvil. Todo en CSS. */
function Demo({ reto }: PropsPantalla<Reto>) {
  const ovejas = reto.negras ? [NEGRA, BLANCA, NEGRA, BLANCA, NEGRA] : [BLANCA, BLANCA, BLANCA];
  return (
    <div class="rb-demo" aria-hidden="true">
      <div class="rb-tele">
        {ovejas.map((s, i) => <span class={`rb-pasa rb-p${i}`} key={i}><img src={s} alt="" /></span>)}
      </div>
      <div class="rb-aparato">
        <div class="rb-cristal"><b>3</b><i /><i /><i /><i /><i /><i /></div>
      </div>
    </div>
  );
}

export const juego: Juego<Reto, Jugada> = { ...puro, Movil, Pantalla, Demo };
