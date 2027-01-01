/* «Calcado»: ver un dibujo tres segundos y repetirlo de memoria. */
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { DIBUJA_MS, GROSOR, VE_AYUDA_MS, VE_MS, calcado, comparar, guias, modelo, simplificar, type Jugada, type Reto } from './calcado-reglas.ts';
import { DIBUJOS } from './calcado-dibujos.ts';
import { Papel, type Trazo } from './papel.tsx';
import { recordado } from './guardado.ts';
import type { Juego, PropsMovil, PropsPantalla } from './tipos.ts';
import './calcado.css';

const O = '#17324d', ROSA = '#c2307a';
const COLORES = [O];

/* Unos trazos como líneas de SVG, en el papel de 1000. */
function Lineas({ trazos, color, ancho }: { trazos: Trazo[]; color: string; ancho: number }) {
  return (
    <g fill="none" stroke={color} stroke-width={ancho} stroke-linecap="round" stroke-linejoin="round">
      {trazos.map(({ p }, i) => <polyline key={i} points={(p.length === 2 ? [...p, ...p] : p).join(' ')} />)}
    </g>
  );
}

const Guias = ({ reto }: { reto: Reto }) => (
  <g fill={ROSA} stroke="#fff" stroke-width="5">
    {guias(reto).map(([x, y], i) => <circle key={i} cx={x} cy={y} r="17" />)}
  </g>
);

interface Marcha { desde: number; trazos: Trazo[]; fin: boolean }

/* La barra del tiempo, que mengua sola. `ya`: lo que ya ha pasado. */
function Barra({ dura, ya }: { dura: number; ya: number }) {
  const retraso = useMemo(() => -ya / 1000, []);
  return <div class="cc-barra"><i style={{ animationDuration: `${dura / 1000}s`, animationDelay: `${retraso}s` }} /></div>;
}

/** Una vez: mirar, dibujar y ver cuánto se parece. */
function Ronda({ reto, ayuda, partida, alAcabar }: { reto: Reto; ayuda: boolean; partida: string; alAcabar(t: Trazo[]): void }) {
  const ve = ayuda ? VE_AYUDA_MS : VE_MS;
  const [memoria] = useState(() => recordado<Marcha>(partida, () => ({ desde: Date.now(), trazos: [], fin: false })));
  const [trazos, setTrazos] = useState<Trazo[]>(memoria.valor.trazos);
  /* Lo último dibujado, aunque aún no se haya vuelto a pintar. */
  const ultimo = useRef(trazos);
  const [, setTic] = useState(0);
  const avisado = useRef(false);

  const { desde } = memoria.valor;
  const pasado = Date.now() - desde;
  const fase = memoria.valor.fin || pasado >= ve + DIBUJA_MS ? 'fin' : pasado < ve ? 'mira' : 'dibuja';
  const quedan = Math.max(1, Math.ceil((ve + DIBUJA_MS - pasado) / 1000));

  const poner = (t: Trazo[], guarda: boolean, fin = false) => {
    ultimo.current = t;
    setTrazos(t);
    if (guarda) memoria.cambiar({ desde, trazos: t, fin });
  };
  const acabar = () => {
    poner(ultimo.current, true, true);
    setTic((n) => n + 1);
  };

  /* Un aviso al acabar de mirar y otro a cada segundo dibujando. */
  useEffect(() => {
    if (fase === 'fin') {
      if (!avisado.current) {
        avisado.current = true;
        alAcabar(simplificar(ultimo.current));
      }
      return;
    }
    const falta = fase === 'mira' ? ve - pasado : (ve + DIBUJA_MS - pasado) % 1000 || 1000;
    const t = window.setTimeout(() => setTic((n) => n + 1), falta + 20);
    return () => clearTimeout(t);
  });

  const final = useMemo(() => {
    if (fase !== 'fin') return null;
    const suyo = simplificar(ultimo.current);
    return { suyo, ...comparar(suyo, reto) };
  }, [fase]);

  if (final) {
    const hay = final.suyo.length > 0;
    return (
      <div class="cc-ronda cc-fin">
        <p class="cc-nota" aria-live="polite">{hay ? <><b>{final.n} %</b> igual</> : 'En blanco'}</p>
        <div class="cc-hoja">
          <svg class="cc-papel" viewBox="0 0 1000 1000" role="img" aria-label="Tu dibujo encima del modelo">
            <g opacity=".55"><Lineas trazos={modelo(reto)} color={ROSA} ancho={34} /></g>
            {hay && <g transform={`translate(${final.dx} ${final.dy}) scale(${final.s}) rotate(${final.giro} ${final.x} ${final.y})`}><Lineas trazos={final.suyo} color={O} ancho={GROSOR / final.s} /></g>}
          </svg>
        </div>
        <p class="cc-leyenda">{hay && <span><i class="cc-tuyo" />el tuyo</span>}<span><i />el modelo</span></p>
      </div>
    );
  }

  const deshacer = () => poner(ultimo.current.slice(0, -1), true);
  return (
    <div class="cc-ronda">
      <p class="cc-nota">{fase === 'mira' ? '¡Míralo bien!' : <>Dibújalo <b class={quedan <= 5 ? 'cc-prisa' : ''}>{quedan}</b></>}</p>
      {fase === 'mira'
        ? <Barra key="mira" dura={ve} ya={pasado} />
        : <Barra key="dibuja" dura={DIBUJA_MS} ya={pasado - ve} />}
      <div class="cc-hoja">
        {fase === 'mira' ? (
          <svg class="cc-papel" viewBox="0 0 1000 1000" role="img" aria-label={`El modelo: ${DIBUJOS[reto.dibujo]!.nombre}`}>
            {ayuda && <Guias reto={reto} />}
            <Lineas trazos={modelo(reto)} color={O} ancho={GROSOR * 1.4} />
          </svg>
        ) : (
          <Papel trazos={trazos} color={0} grosor={GROSOR} colores={COLORES}
            alCambiar={(t, que) => poner(t, que !== 'punto')}
            guia={ayuda ? <svg viewBox="0 0 1000 1000"><Guias reto={reto} /></svg> : undefined} />
        )}
      </div>
      <div class={`cc-botones${fase === 'mira' ? ' cc-oculto' : ''}`}>
        <button type="button" class="cc-deshacer" disabled={fase === 'mira' || !trazos.length} onClick={deshacer}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4L3 10l6 6M3 10h11a6 6 0 010 12h-3" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" /></svg>
          Deshacer
        </button>
        <button type="button" class="cc-listo" disabled={fase === 'mira' || !trazos.length} onClick={acabar}>Ya está</button>
      </div>
    </div>
  );
}

/* Para probar, otro dibujo: nunca el del reto. */
const otro = (reto: Reto): Reto => ({
  dibujo: (reto.dibujo + 1 + Math.floor(Math.random() * (DIBUJOS.length - 1))) % DIBUJOS.length,
  espejo: Math.random() < 0.5,
});

function Movil({ reto, ayuda, practica, partida, alTerminar }: PropsMovil<Reto, Jugada>) {
  /* La práctica empieza al tocar: así da tiempo a leer antes de ver el dibujo. */
  const [prueba, setPrueba] = useState<{ reto: Reto; n: number } | null>(null);
  const [acabada, setAcabada] = useState(false);
  const probar = () => {
    setAcabada(false);
    setPrueba({ reto: otro(reto), n: (prueba?.n ?? 0) + 1 });
  };
  if (!practica) {
    return (
      <div class="cc-movil">
        <Ronda reto={reto} ayuda={ayuda} partida={partida} alAcabar={(t) => alTerminar(t.length ? { trazos: t } : null)} />
      </div>
    );
  }
  return (
    <div class="cc-movil cc-practica">
      {prueba
        ? <Ronda key={prueba.n} reto={prueba.reto} ayuda={ayuda} partida="" alAcabar={() => setAcabada(true)} />
        : (
          <div class="cc-ronda">
            <p class="cc-nota">Míralo y dibújalo</p>
            <div class="cc-hoja"><div class="cc-papel cc-tapado"><b>?</b></div></div>
          </div>
        )}
      {(!prueba || acabada) && <button type="button" class="cc-probar" onClick={probar}>{prueba ? 'Otra vez' : 'Ver el dibujo'}</button>}
    </div>
  );
}

/* Un caballete con el lienzo tapado: el modelo no sale. */
function Pantalla({ reto }: PropsPantalla<Reto>) {
  return (
    <div class="cc-pantalla">
      <p>{calcado.frase(reto)}</p>
      <svg viewBox="0 0 400 420" aria-hidden="true">
        <ellipse cx="200" cy="404" rx="170" ry="14" fill={O} opacity=".25" />
        <g stroke={O} stroke-width="6" stroke-linejoin="round">
          <path d="M188 20h24l16 370h-24z" fill="#8a5426" />
          <path d="M150 60l22 6-82 338-28-4zM250 60l-22 6 82 338 28-4z" fill="#d99a55" />
          <rect x="62" y="62" width="276" height="250" rx="8" fill="#fffdf6" />
          <path d="M44 306h312v26H44z" fill="#b87a3a" />
          <path d="M52 66C90 40 150 34 200 40s112-2 148 28c-8 60 2 130 12 198q-30 22-56 4-28 26-58 4-30 26-62 2-32 26-62-2-34 22-82 2C52 196 62 120 52 66z" fill={ROSA} />
        </g>
        <path d="M100 66c-4 60-22 130-26 210M158 56c6 70-10 150-6 224M246 58c-8 60 14 150 8 222M304 66c0 70 22 130 30 208" fill="none" stroke="#8c1c56" stroke-width="12" stroke-linecap="round" opacity=".6" />
        <path d="M122 62c-2 60-18 130-18 200M200 54c10 70 0 140 4 200M276 62c-4 60 14 130 16 196" fill="none" stroke="#f06aaa" stroke-width="10" stroke-linecap="round" opacity=".7" />
        <g class="cc-duda">
          <circle cx="200" cy="166" r="54" fill="#fff8e6" stroke={O} stroke-width="6" />
          <text x="200" y="193" text-anchor="middle" font-size="78" font-family="'Titan One', sans-serif" fill={O}>?</text>
        </g>
        <path d="M44 332h312" stroke="#f2c27e" stroke-width="4" />
        <g stroke={O} stroke-width="5" stroke-linejoin="round">
          <path d="M96 306l70-14 4 14z" fill="#ffcf3f" /><path d="M166 306l-4-14 22 8z" fill="#fff8e6" />
          <path d="M232 292h84v14h-84z" fill="#2f6fed" /><path d="M316 292l22 7-22 7z" fill="#ffd9b3" />
        </g>
      </svg>
    </div>
  );
}

/* Enseña qué hacer: se ve el dibujo, se va y el lápiz lo repite. Todo en CSS. */
function Demo({ reto }: PropsPantalla<Reto>) {
  /* Nunca el del reto. */
  const m = useMemo(() => modelo({ dibujo: (reto.dibujo + 7) % DIBUJOS.length, espejo: false }), [reto.dibujo]);
  return (
    <div class="cc-demo" aria-hidden="true">
      <div class="cc-papel">
        <svg viewBox="0 0 1000 1000">
          <g class="cc-d-modelo"><Lineas trazos={m} color={O} ancho={30} /></g>
          <g class="cc-d-mio">
            {m.map((t, i) => <g class="cc-d-trazo" style={{ animationDelay: `${i * (2.4 / m.length)}s` }} key={i}><Lineas trazos={[t]} color={ROSA} ancho={30} /></g>)}
          </g>
        </svg>
        <svg class="cc-d-ojo" viewBox="0 0 60 40"><path d="M3 20Q30-10 57 20Q30 50 3 20Z" fill="#fff" stroke={O} stroke-width="5" stroke-linejoin="round" /><circle cx="30" cy="20" r="9" fill={O} /></svg>
        <svg class="cc-d-lapiz" viewBox="0 0 60 60"><path d="M4 56l5-18L41 6l13 13-32 32z" fill="#ffcf3f" stroke={O} stroke-width="5" stroke-linejoin="round" /><path d="M4 56l5-18 13 13z" fill="#ffd9b3" stroke={O} stroke-width="5" stroke-linejoin="round" /></svg>
      </div>
    </div>
  );
}

/* Lo que ha dibujado cada uno, para su tarjeta. */
function Miniatura({ jugada }: { jugada: Jugada; reto: Reto }) {
  return (
    <svg class="cc-mini" viewBox="-40 -40 1080 1080">
      <rect x="-25" y="-25" width="1050" height="1050" rx="90" fill="#fffdf6" stroke={O} stroke-width="30" />
      <Lineas trazos={jugada.trazos} color={O} ancho={34} />
    </svg>
  );
}

export { calcado };
export const juego: Juego<Reto, Jugada> = { ...calcado, sinTerminar: 'En blanco', Movil, Pantalla, Demo, Miniatura };
