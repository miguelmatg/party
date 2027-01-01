import { useEffect, useState } from 'preact/hooks';
import { eco as puro, alVolver, barajar, nota, siguiente, ENTREGA, LIMITE, MARGEN, PRIMERA, QUIETO, TOPE, type Corte, type Jugada, type Reto } from './eco-reglas.ts';
import { despertar, estaMudo, silenciar, tocarFallo, tocarNota } from './eco-sonido.ts';
import { recordado } from './guardado.ts';
import type { Juego, PropsMovil, PropsPantalla } from './tipos.ts';
import './eco.css';

export { puro as eco };

const TINTA = '#17324d';
/* Rojo, amarillo, azul y verde: cada uno con su dibujo, para no depender del color. */
const TAMBORES = [
  { nombre: 'rojo', color: '#e8374f', sombra: '#a31c36', dibujo: <path d="M60 51l5.5 11 12 1.8-8.7 8.5 2 12L60 78.6l-10.8 5.7 2-12-8.7-8.5 12-1.8z" /> },
  { nombre: 'amarillo', color: '#ffc62b', sombra: '#d08a0a', dibujo: <circle cx="60" cy="68" r="15" /> },
  { nombre: 'azul', color: '#2f6fed', sombra: '#1c469e', dibujo: <path d="M60 51l18 31H42z" /> },
  { nombre: 'verde', color: '#3aa84a', sombra: '#1f7433', dibujo: <path d="M47 55h26v26H47z" /> },
];

/* Un tambor de feria. `luz` lo enciende: un resplandor detrás y el parche en blanco. */
function Tambor({ c }: { c: number }) {
  const t = TAMBORES[c]!;
  return (
    <svg viewBox="0 0 120 108" aria-hidden="true">
      <g class="ec-luz">
        <ellipse cx="60" cy="58" rx="66" ry="57" fill={t.color} opacity=".35" />
        <ellipse cx="60" cy="58" rx="57" ry="50" fill="#ffe14d" />
      </g>
      <ellipse cx="60" cy="100" rx="45" ry="7" fill={TINTA} opacity=".25" />
      <path d="M14 31v53c0 11 21 19 46 19s46-8 46-19V31z" fill={t.color} stroke={TINTA} stroke-width="4" stroke-linejoin="round" />
      <path d="M84 47v53c13-4 22-9 22-16V31z" fill={t.sombra} />
      <path d="M22 45v40" stroke="#fff" stroke-width="7" stroke-linecap="round" opacity=".4" />
      <path d="M15 40l15 55 15-46 15 53 15-53 15 46 15-55" fill="none" stroke="#fff3c4" stroke-width="2.500" stroke-linejoin="round" opacity=".8" />
      <path class="ec-luz" d="M14 31v53c0 11 21 19 46 19s46-8 46-19V31z" fill="#fff" fill-opacity=".38" />
      <g fill="#fff" stroke={TINTA} stroke-width="4" stroke-linejoin="round">{t.dibujo}</g>
      <path d="M14 82c0 11 21 19 46 19s46-8 46-19" fill="none" stroke={TINTA} stroke-width="9" />
      <path d="M14 82c0 11 21 19 46 19s46-8 46-19" fill="none" stroke="#ffe08a" stroke-width="4" />
      <ellipse cx="60" cy="31" rx="46" ry="19" fill="#ffe08a" stroke={TINTA} stroke-width="4" />
      <ellipse cx="60" cy="31" rx="38" ry="13.500" fill="#f6e3bd" stroke={TINTA} stroke-width="2.500" />
      <ellipse class="ec-luz" cx="60" cy="31" rx="38" ry="13.500" fill="#fff" />
    </svg>
  );
}

interface Marcha extends Corte {
  /** Los toques que lleva de la serie de ahora. */
  pos: number;
  hecho: number;
  ms: number;
  /** El fallo que perdona la ayuda, ya gastado. */
  perdon: boolean;
  fin: boolean;
  empezado: number;
  /** Desde cuándo le toca repetir la serie de ahora. */
  turno: number | null;
  /** Qué color es cada número de la serie, y qué color hay en cada sitio: distinto en cada móvil. */
  color: number[];
  sitio: number[];
}
type Fase = 'quieto' | 'pausa' | 'escucha' | 'toca' | 'bien' | 'mal' | 'fin';

const Altavoz = ({ mudo }: { mudo: boolean }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M3 9h4l6-5v16l-6-5H3z" fill="currentColor" />
    <path d={mudo ? 'M16 9l6 6M22 9l-6 6' : 'M16 8.500q3 3.500 0 7M19 6q5 6 0 12'} fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" />
  </svg>
);

function Mesa({ reto, ayuda, practica, partida, alTerminar, alMarcar, conexion }: PropsMovil<Reto, Jugada>) {
  const [caja] = useState(() => recordado<Marcha>(partida, () => ({
    hecho: 0, ms: 0, perdon: false, fin: false, empezado: Date.now(), turno: null, pos: 0, ultimo: null, mostrando: false, cortado: false, color: barajar(Math.random), sitio: barajar(Math.random),
  })));
  const [, setVuelta] = useState(0);
  const repinta = () => setVuelta((n) => n + 1);
  const [mudo, setMudo] = useState(estaMudo);
  /* Lo de cada toque va aquí y no en el estado: dos seguidos no esperan a que se repinte. */
  const [v] = useState(() => ({
    fase: (caja.valor.fin ? 'fin' : practica ? 'quieto' : 'pausa') as Fase,
    serie: practica ? [] as number[] : reto.serie,
    guion: [] as number[],
    luces: [] as number[],
    tambor: [] as (HTMLElement | null)[],
    entregado: false,
    avisar: alTerminar,
  }));
  const m = caja.valor;
  v.avisar = alTerminar;
  const guarda = () => caja.cambiar(caja.valor);
  const inicio = practica ? 2 : PRIMERA;
  const largo = () => (caja.valor.hecho ? caja.valor.hecho + 1 : inicio);

  const luego = (ms: number, f: () => void) => v.guion.push(window.setTimeout(f, ms));
  const para = () => { v.guion.forEach(clearTimeout); v.guion = []; };
  const pon = (fase: Fase) => { v.fase = fase; repinta(); };

  const enciende = (c: number, ms: number, clase = 'ec-on') => {
    const el = v.tambor[c];
    if (!el) return;
    clearTimeout(v.luces[c]);
    el.classList.remove('ec-on', 'ec-no');
    void el.offsetWidth; /* así el golpe vuelve a empezar aunque se repita el color */
    el.classList.add(clase);
    v.luces[c] = window.setTimeout(() => el.classList.remove(clase), ms);
  };

  const entrega = () => {
    if (v.entregado || practica) return;
    v.entregado = true;
    const { hecho, ms } = caja.valor;
    v.avisar(hecho ? { n: hecho, ms: Math.min(LIMITE, Math.max(0, Math.round(ms))) } : null);
  };
  const acaba = (espera = 1300) => {
    para();
    Object.assign(caja.valor, { fin: true, ultimo: null, mostrando: false });
    guarda();
    pon('fin');
    if (espera) luego(espera, entrega);
    else entrega();
  };
  const esperaToque = (queda = QUIETO) => { para(); luego(queda, () => acaba()); };
  const llena = () => { while (v.serie.length < largo()) v.serie.push(siguiente(v.serie, Math.random)); };

  /* La serie de ahora, desde el principio. */
  const muestra = () => {
    para();
    Object.assign(caja.valor, { pos: 0, ultimo: null, mostrando: true });
    guarda();
    llena();
    const n = largo(), dura = nota(n, ayuda);
    pon('escucha');
    for (let i = 0; i < n; i++) {
      luego(500 + i * dura, () => {
        const c = caja.valor.color[v.serie[i]!]!;
        enciende(c, dura * 0.72);
        tocarNota(c, dura * 0.8);
      });
    }
    luego(500 + n * dura, () => {
      const marcha = caja.valor;
      marcha.turno = marcha.turno ?? Date.now();
      marcha.ultimo = Date.now();
      marcha.mostrando = false;
      guarda();
      pon('toca');
      esperaToque();
    });
  };

  const falla = () => {
    const marcha = caja.valor;
    if (!ayuda || marcha.perdon) { acaba(); return; }
    Object.assign(marcha, { perdon: true, pos: 0, ultimo: null, mostrando: false });
    guarda();
    para();
    pon('mal');
    luego(1300, muestra);
  };

  /* Tras bloquear el móvil o recargar. Lo ya tocado se conserva y la serie no se regala. */
  const vuelve = () => {
    const marcha = caja.valor;
    const que = alVolver(marcha, Date.now());
    if (que === 'sigue') {
      llena();
      pon('toca');
      esperaToque(marcha.ultimo! + QUIETO + MARGEN - Date.now());
    } else if (que === 'tarde') acaba();
    else if (que === 'fallo') falla();
    else {
      if (que === 'repite') marcha.cortado = true;
      muestra();
    }
  };

  const toque = (c: number) => {
    despertar();
    if (v.fase !== 'toca') return;
    enciende(c, 220);
    navigator.vibrate?.(15);
    const marcha = caja.valor;
    if (c !== marcha.color[v.serie[marcha.pos]!]) {
      enciende(c, 600, 'ec-no');
      tocarFallo();
      falla();
      return;
    }
    tocarNota(c, 260);
    marcha.pos++;
    if (marcha.pos < largo()) {
      marcha.ultimo = Date.now();
      guarda();
      esperaToque();
      repinta();
      return;
    }
    marcha.ms += Date.now() - (marcha.turno ?? Date.now());
    marcha.turno = null;
    marcha.hecho = largo();
    Object.assign(marcha, { pos: 0, ultimo: null, cortado: false });
    guarda();
    if (!practica) alMarcar(`Va por ${marcha.hecho}`);
    if (!practica && marcha.hecho >= TOPE) { acaba(); return; }
    para();
    pon('bien');
    luego(900, muestra);
  };

  const probar = () => {
    despertar();
    Object.assign(caja.valor, { hecho: 0, ms: 0, perdon: false, turno: null, pos: 0, ultimo: null, mostrando: false, cortado: false });
    v.serie = [];
    muestra();
  };

  useEffect(() => {
    /* iOS solo abre el audio al levantar el dedo o con un clic. */
    const avisos = ['touchend', 'pointerup', 'click'];
    avisos.forEach((a) => document.addEventListener(a, despertar, true));
    return () => {
      avisos.forEach((a) => document.removeEventListener(a, despertar, true));
      para();
      v.luces.forEach(clearTimeout);
    };
  }, []);

  /* Con el móvil bloqueado los plazos siguen corriendo. */
  useEffect(() => {
    let tope = 0;
    const mira = () => {
      if (!practica && !v.entregado && Date.now() - caja.valor.empezado >= ENTREGA) { acaba(0); return; }
      if (document.hidden) {
        if (v.fase !== 'quieto' && v.fase !== 'fin') { para(); pon('pausa'); }
      } else if (v.fase === 'pausa') vuelve();
    };
    document.addEventListener('visibilitychange', mira);
    if (!practica) {
      /* Recargado tras acabar: se vuelve a mandar lo mismo. */
      if (caja.valor.fin) entrega();
      else {
        tope = window.setTimeout(() => { if (!v.entregado) acaba(0); }, Math.max(0, caja.valor.empezado + ENTREGA - Date.now()));
        mira();
      }
    }
    return () => { clearTimeout(tope); document.removeEventListener('visibilitychange', mira); };
  }, []);

  useEffect(() => {
    if (!practica && caja.valor.hecho) alMarcar(`Va por ${caja.valor.hecho}`);
  }, [conexion]);

  const n = largo();
  const parado = practica && (v.fase === 'quieto' || v.fase === 'fin');
  const cartel = v.fase === 'toca' ? 'Te toca'
    : v.fase === 'bien' ? '¡Bien!'
      : v.fase === 'mal' ? '¡Uy! Otra vez'
        : v.fase === 'fin' ? (m.hecho >= TOPE && !practica ? '¡Todas!' : m.hecho ? `Has llegado a ${m.hecho}` : 'Ni la primera')
          : v.fase === 'quieto' ? 'Repite la serie' : 'Escucha';

  return (
    <div class="ec-movil">
      <div class={`ec-tambores ec-${v.fase}`}>
        {m.sitio.map((c, i) => (
          <button type="button" key={c} class={`ec-tambor ec-s${i}`} aria-label={`Tambor ${TAMBORES[c]!.nombre}`}
            ref={(el) => { v.tambor[c] = el; }}
            /* iOS 12 no tiene PointerEvent. */
            {...('PointerEvent' in window ? { onPointerDown: () => toque(c) } : { onTouchStart: () => toque(c) })}
            onClick={(e) => { if (e.detail === 0) toque(c); /* con teclado */ }}>
            <Tambor c={c} />
          </button>
        ))}
        {parado && <button type="button" class="ec-probar" onClick={probar}>{v.fase === 'quieto' ? 'Probar' : 'Otra vez'}</button>}
      </div>
      <div class="ec-pie">
        <div class={`ec-cartel ec-es-${v.fase}`} role="status">
          <b>{cartel}</b>
          {v.fase !== 'fin' && v.fase !== 'quieto' && (
            <span class="ec-puntos" aria-label={`Serie de ${n}`}>
              {Array.from({ length: v.fase === 'bien' ? m.hecho : n }, (_, i) => <i key={i} class={v.fase === 'bien' || (v.fase === 'toca' && i < m.pos) ? 'ec-si' : ''} />)}
            </span>
          )}
        </div>
        <button type="button" class="ec-sonido" aria-label={mudo ? 'Activar el sonido' : 'Quitar el sonido'} aria-pressed={mudo}
          onClick={() => { silenciar(!mudo); setMudo(!mudo); despertar(); }}>
          <Altavoz mudo={mudo} />
        </button>
      </div>
    </div>
  );
}

const Movil = (p: PropsMovil<Reto, Jugada>) => <Mesa {...p} />;

/* Los cuatro en un escenario, tocando solos un compás que no tiene que ver con la serie. */
function Escenario() {
  return (
    <div class="ec-escenario" aria-hidden="true">
      {TAMBORES.map((_, c) => <div class={`ec-solo ec-c${c}`} key={c}><Tambor c={c} /></div>)}
      <div class="ec-tablas" />
    </div>
  );
}

function Pantalla(_: PropsPantalla<Reto>) {
  return (
    <div class="ec-pantalla">
      <p>Repite la serie en tu móvil</p>
      <Escenario />
    </div>
  );
}

/* Enseña qué hacer: suenan tres en el móvil y un dedo los repite. Todo en CSS. */
function Demo(_: PropsPantalla<Reto>) {
  return (
    <div class="ec-demo" aria-hidden="true">
      {[0, 1, 2, 3].map((c) => <div class={`ec-solo ec-d${c}`} key={c}><Tambor c={c} /></div>)}
      <svg class="ec-dedo" viewBox="0 0 60 80"><path d="M20 78C8 62 2 50 6 45s10 1 14 7V10c0-9 13-9 13 0v24c3-5 11-4 12 2 4-3 10-1 10 5v20c0 9-4 13-6 17z" fill="#ffd9b3" stroke={TINTA} stroke-width="4" stroke-linejoin="round" /></svg>
    </div>
  );
}

export const juego: Juego<Reto, Jugada> = { ...puro, sinTerminar: 'Ni la primera', Movil, Pantalla, Demo };
