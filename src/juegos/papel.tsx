/* El papel de dibujo: un cuadrado donde se dibuja con el dedo. Lo usan «Calcado» y «Mini garabatos». */
import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef } from 'preact/hooks';
import { pintar, type Trazo } from './papel-trazos.ts';
import './papel.css';

export { pintar, validaTrazos, type Trazo } from './papel-trazos.ts';

/* Puntos más juntos que esto (en unidades de papel) no se guardan. */
const JUNTOS = 5;

export interface PropsPapel {
  /** Lo dibujado: manda quien lo usa (deshacer y borrar es cambiar esto). */
  trazos: Trazo[];
  color: number;
  grosor: number;
  colores: string[];
  apagado?: boolean;
  /** 'punto': el trazo sigue; 'fin': se ha levantado el dedo; 'otro': se ha quitado un trazo. */
  alCambiar(trazos: Trazo[], que: 'punto' | 'fin' | 'otro'): void;
  /** Se ve debajo de la tinta. */
  guia?: ComponentChildren;
}

interface Dedo { clientX: number; clientY: number }

const igual = (a: Trazo[], b: Trazo[]) => a.length === b.length && a.every((t, i) => {
  const u = b[i]!, n = t.p.length;
  return t.c === u.c && t.g === u.g && n === u.p.length && t.p.every((v, k) => v === u.p[k]);
});

export function Papel(props: PropsPapel) {
  const lienzo = useRef<HTMLCanvasElement>(null);
  const ahora = useRef(props);
  ahora.current = props;
  /* Lo que hay pintado, con el trazo a medias, y el dedo que lo está haciendo. */
  const hecho = useRef<Trazo[]>(props.trazos);
  const dedo = useRef<number | null>(null);
  const cuadro = useRef(0);

  const repintar = () => {
    const c = lienzo.current!, ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, c.width, c.height);
    pintar(ctx, hecho.current, c.width, ahora.current.colores);
  };
  /* A la densidad del móvil, como mucho 2. Cambiar el tamaño borra el lienzo. */
  const medir = () => {
    const c = lienzo.current!;
    const lado = Math.round(c.clientWidth * Math.min(2, window.devicePixelRatio || 1));
    if (!lado || lado === c.width) return;
    c.width = c.height = lado;
    repintar();
  };
  const avisar = (que: 'punto' | 'fin' | 'otro') => {
    cancelAnimationFrame(cuadro.current);
    cuadro.current = 0;
    /* Una copia: el trazo a medias sigue creciendo. */
    ahora.current.alCambiar(hecho.current.map((t) => ({ c: t.c, g: t.g, p: t.p.slice() })), que);
  };

  useEffect(() => {
    medir();
    window.addEventListener('resize', medir);
    /* El hueco puede cambiar sin que cambie la ventana (aparece un botón, llega la letra). */
    const mira = 'ResizeObserver' in window ? new ResizeObserver(medir) : null;
    mira?.observe(lienzo.current!);
    return () => {
      window.removeEventListener('resize', medir);
      mira?.disconnect();
      cancelAnimationFrame(cuadro.current);
    };
  }, []);

  useLayoutEffect(() => {
    if (igual(props.trazos, hecho.current)) return;
    /* Lo han cambiado desde fuera: lo que se estuviera trazando se deja. */
    cancelAnimationFrame(cuadro.current);
    cuadro.current = 0;
    dedo.current = null;
    hecho.current = props.trazos;
    repintar();
  }, [props.trazos]);

  /* Pinta solo el último tramo: de un punto medio al siguiente. */
  const tramo = (t: Trazo, cierre: boolean) => {
    const c = lienzo.current!, ctx = c.getContext('2d');
    if (!ctx) return;
    const k = c.width / 1000, p = t.p, n = p.length;
    if (n === 2) {
      pintar(ctx, [t], c.width, ahora.current.colores);
      return;
    }
    const en = (i: number) => p[i]! * k;
    const medio = (i: number) => ((p[i]! + p[i + 2]!) / 2) * k;
    ctx.strokeStyle = ahora.current.colores[t.c] ?? '#17324d';
    ctx.lineWidth = t.g * k;
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (cierre) {
      ctx.moveTo(medio(n - 4), medio(n - 3));
      ctx.lineTo(en(n - 2), en(n - 1));
    } else if (n === 4) {
      ctx.moveTo(en(0), en(1));
      ctx.lineTo(medio(0), medio(1));
    } else {
      ctx.moveTo(medio(n - 6), medio(n - 5));
      ctx.quadraticCurveTo(en(n - 4), en(n - 3), medio(n - 4), medio(n - 3));
    }
    ctx.stroke();
  };

  const donde = (e: Dedo) => {
    const r = lienzo.current!.getBoundingClientRect();
    const en = (v: number) => Math.max(0, Math.min(1000, Math.round((v / (r.width || 1)) * 1000)));
    return [en(e.clientX - r.left), en(e.clientY - r.top)] as const;
  };
  const baja = (id: number, e: Dedo) => {
    const { apagado, color, grosor } = ahora.current;
    if (apagado || dedo.current !== null) return;
    medir();
    dedo.current = id;
    const t = { c: color, g: grosor, p: [...donde(e)] };
    hecho.current = [...hecho.current, t];
    tramo(t, false);
    cuadro.current = cuadro.current || requestAnimationFrame(() => avisar('punto'));
  };
  /* Añade un punto al trazo a medias, si se ha movido lo bastante. */
  const sigue = (e: Dedo, todos = false) => {
    const t = hecho.current[hecho.current.length - 1]!, [x, y] = donde(e), n = t.p.length;
    const d = Math.hypot(x - t.p[n - 2]!, y - t.p[n - 1]!);
    if (d < (todos ? 1 : JUNTOS)) return;
    t.p.push(x, y);
    tramo(t, false);
  };
  const mueve = (id: number, e: Dedo) => {
    if (dedo.current !== id) return;
    if (ahora.current.apagado) {
      sube(id);
      return;
    }
    sigue(e);
    cuadro.current = cuadro.current || requestAnimationFrame(() => avisar('punto'));
  };
  const sube = (id: number, e?: Dedo) => {
    if (dedo.current !== id) return;
    if (e && !ahora.current.apagado) sigue(e, true);
    dedo.current = null;
    const t = hecho.current[hecho.current.length - 1]!;
    if (t.p.length > 2) tramo(t, true);
    avisar('fin');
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
    onPointerCancel: (e: PointerEvent) => sube(e.pointerId),
  } : {
    onTouchStart: porDedo(baja), onTouchMove: porDedo(mueve), onTouchEnd: porDedo(sube),
    onTouchCancel: porDedo((id) => sube(id)),
  };

  return (
    <div class={`papel${props.apagado ? ' papel-apagado' : ''}`}>
      {props.guia && <div class="papel-guia">{props.guia}</div>}
      <canvas ref={lienzo} {...manos} />
    </div>
  );
}
