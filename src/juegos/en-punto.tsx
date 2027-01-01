import { useEffect, useRef, useState } from 'preact/hooks';
import { enPunto, seEsconde, segundos, topeMs } from './en-punto-reglas.ts';
import type { Juego, PropsMovil, PropsPantalla } from './tipos.ts';
import { guardar, leer } from '../comun.ts';
import './en-punto.css';

const RELOJ = 'party-reloj-';

/* Cuándo arrancó el reloj de esta partida: ahora, o antes si se ha recargado la página. */
function arrancado(partida: string): number {
  try {
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i);
      if (k && k.indexOf(RELOJ) === 0 && k !== RELOJ + partida) localStorage.removeItem(k);
    }
  } catch { /* sin almacenamiento */ }
  let t = leer<number>(RELOJ + partida);
  if (typeof t !== 'number') guardar(RELOJ + partida, (t = Date.now()));
  return t;
}

/* El reloj que se ve: cambia solo su texto, y solo hasta que se esconde. */
function useReloj(texto: { current: HTMLElement | null }, desde: number | null, esconde: number) {
  useEffect(() => {
    const el = texto.current;
    if (!el || desde === null) return;
    let cuadro = 0;
    const pinta = () => {
      const s = (performance.now() - desde) / 1000;
      const t = s < esconde ? Math.max(0, s).toFixed(1).replace('.', ',') : '?';
      if (el.textContent !== t) el.textContent = t;
      if (s < esconde) cuadro = requestAnimationFrame(pinta);
    };
    pinta();
    return () => cancelAnimationFrame(cuadro);
  }, [desde, esconde]);
}

type Estado = { fase: 'quieto' } | { fase: 'corre'; desde: number } | { fase: 'parado'; ms: number | null };

function comentario(ms: number, reto: number) {
  const d = Math.round(ms / 10) - reto * 100;
  if (!d) return '¡Clavado!';
  return d < 0 ? `Te faltaron ${segundos(-d * 10)} segundos` : `Te pasaste ${segundos(d * 10)} segundos`;
}

function Movil({ reto, ayuda, practica, partida, alTerminar }: PropsMovil<number, number>) {
  const [estado, setEstado] = useState<Estado>({ fase: 'quieto' });
  const reloj = useRef<HTMLDivElement>(null);
  const desde = useRef<number | null>(null);
  const parado = useRef(0);
  const avisar = useRef(alTerminar);
  avisar.current = alTerminar;

  /* `ya`: milisegundos que el reloj lleva corriendo. */
  const arrancar = (ya = 0) => {
    desde.current = performance.now() - ya;
    setEstado({ fase: 'corre', desde: desde.current });
  };
  const parar = (ahora: number) => {
    if (desde.current === null) return;
    const pasado = Math.round(ahora - desde.current);
    const ms = pasado < topeMs(reto) ? Math.max(1, pasado) : null;
    desde.current = null;
    parado.current = ahora;
    setEstado({ fase: 'parado', ms });
    avisar.current(ms);
  };

  /* En el juego de verdad el reloj arranca con el «¡Ya!». */
  useEffect(() => { if (!practica) arrancar(partida ? Math.max(0, Date.now() - arrancado(partida)) : 0); }, []);
  useReloj(reloj, estado.fase === 'corre' ? estado.desde : null, seEsconde(reto, ayuda));
  /* Si no se para, se acaba solo. */
  useEffect(() => {
    if (estado.fase !== 'corre') return;
    const t = window.setTimeout(() => parar(performance.now()), Math.max(0, topeMs(reto) - (performance.now() - estado.desde)));
    return () => clearTimeout(t);
  }, [estado]);

  const toque = () => {
    const ahora = performance.now();
    if (desde.current !== null) parar(ahora);
    /* Un segundo toque sin querer no empieza otra prueba. */
    else if (practica && ahora - parado.current > 500) arrancar();
  };
  const puede = estado.fase === 'corre' || practica;

  return (
    <div class="ep-movil">
      {estado.fase === 'parado'
        ? <div class="ep-marca" key="fin">{estado.ms === null ? 'Sin parar' : `${segundos(estado.ms)} segundos`}</div>
        : <div class="ep-marca ep-grande" key="va" ref={reloj}>0,0</div>}
      <p class="ep-nota">
        {estado.fase === 'quieto' && 'Toca para arrancar el reloj'}
        {estado.fase === 'corre' && `Páralo a los ${reto} segundos`}
        {estado.fase === 'parado' && (estado.ms === null ? 'Se ha acabado el tiempo' : comentario(estado.ms, reto))}
      </p>
      <button type="button" class="ep-boton" disabled={!puede} onPointerDown={toque}
        onClick={(e) => { if (e.detail === 0) toque(); /* con teclado */ }}>
        {estado.fase === 'corre' || !practica ? '¡Para!' : estado.fase === 'quieto' ? 'Probar' : 'Otra vez'}
      </button>
    </div>
  );
}

function Pantalla({ reto }: PropsPantalla<number>) {
  const reloj = useRef<HTMLDivElement>(null);
  const [desde] = useState(() => performance.now());
  useReloj(reloj, desde, seEsconde(reto, false));
  return (
    <div class="ep-pantalla">
      <p>Páralo a los {reto} segundos</p>
      <div class="ep-reloj" ref={reloj}>0,0</div>
    </div>
  );
}

/* Enseña qué hacer: el reloj corre, se esconde y un dedo lo para. Todo en CSS. */
function Demo({ reto }: PropsPantalla<number>) {
  const esconde = seEsconde(reto, false);
  return (
    <div class="ep-demo" aria-hidden="true">
      <div class="ep-reloj">
        {[0, 1, 2, 3].map((s) => <span class="ep-paso" key={s} style={{ animationDelay: `${s}s` }}>{s <= esconde ? `${s},0` : '?'}</span>)}
        <span class="ep-oculto">?</span>
        <span class="ep-final">{reto},0</span>
      </div>
      <div class="ep-aparato">
        <div class="ep-cristal"><b /></div>
        <svg viewBox="0 0 60 80"><path d="M20 78C8 62 2 50 6 45s10 1 14 7V10c0-9 13-9 13 0v24c3-5 11-4 12 2 4-3 10-1 10 5v20c0 9-4 13-6 17z" fill="#ffd9b3" stroke="#17324d" stroke-width="4" stroke-linejoin="round" /></svg>
      </div>
    </div>
  );
}

export const juego: Juego<number, number> = { ...enPunto, Movil, Pantalla, Demo };
