import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import {
  garabatos as puro, barajar, buscar, muestra, paraProbar, corta, recortar, aligerar, castigo, lotesNuevos, juntar, lienzoVacio, validaVivo,
  COLORES, GRUESOS, DURA, ABREN, type Reto, type Jugada, type Trazo, type Lienzo,
} from './garabatos-reglas.ts';
import { Papel, pintar } from './papel.tsx';
import { recordado } from './guardado.ts';
import type { Juego, PropsMovil, PropsPantalla } from './tipos.ts';
import './garabatos.css';

export { puro as garabatos };

/* Los puntos nuevos salen juntos cada este rato. */
const CADA = 80;

/** Un canvas cuadrado que solo pinta lo que todavía no ha pintado. Devuelve cómo avisarle. */
function useTinta() {
  const lienzo = useRef<HTMLCanvasElement>(null);
  const hecho = useRef<{ v: number; largos: number[] }>({ v: 0, largos: [] });
  const pinta = (v: number, tz: Trazo[]) => {
    const c = lienzo.current, ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    const antes = hecho.current;
    if (v !== antes.v || antes.largos.some((n, i) => !tz[i] || tz[i]!.p.length < n)) {
      ctx.clearRect(0, 0, c.width, c.height);
      antes.largos = [];
    }
    tz.forEach((t, i) => {
      const ya = antes.largos[i] ?? 0;
      /* Desde dos puntos antes, para que la curva siga sin cortes. */
      if (t.p.length > ya) pintar(ctx, [ya > 4 ? { c: t.c, g: t.g, p: t.p.slice(ya - 4) } : t], c.width, COLORES);
    });
    hecho.current = { v, largos: tz.map((t) => t.p.length) };
  };
  return { lienzo, pinta };
}

/* La barra del tiempo: una sola animación, que al recargar empieza por donde iba. */
const Reloj = ({ pasado, dura = DURA }: { pasado: number; dura?: number }) => (
  <div class="gg-reloj" aria-hidden="true"><i style={{ animationDuration: `${dura}ms`, animationDelay: `-${pasado}ms` }} /></div>
);

const ANCHOS = ['Trazo fino', 'Trazo gordo'];
const NOMBRES_COLOR = ['Negro', 'Rojo', 'Azul', 'Verde', 'Amarillo', 'Marrón'];

function Dibujante({ reto, practica, partida, alVivo, alMarcar, conexion }: PropsMovil<Reto, Jugada>) {
  const guardado = useMemo(() => recordado(partida, () => ({ desde: Date.now(), v: 0, trazos: [] as Trazo[] })), []);
  const [palabra] = useState(() => (practica ? paraProbar(reto, Math.random) : reto.palabra));
  const [trazos, setTrazos] = useState(guardado.valor.trazos);
  const [color, setColor] = useState(0);
  const [grosor, setGrosor] = useState(0);
  const envio = useRef({ trazos, enviados: [] as number[], espera: 0 });
  const vivo = useRef(alVivo);
  vivo.current = alVivo;

  const guardar = () => guardado.cambiar({ ...guardado.valor, trazos: envio.current.trazos });
  /* El dibujo entero, con una versión nueva: lo que viniera de antes ya no cuenta. */
  const entero = () => {
    const e = envio.current;
    clearTimeout(e.espera);
    e.espera = 0;
    e.enviados = e.trazos.map((t) => t.p.length);
    guardado.cambiar({ ...guardado.valor, trazos: e.trazos, v: guardado.valor.v + 1 });
    vivo.current({ t: 'todo', v: guardado.valor.v, tz: e.trazos });
  };
  const lotes = () => {
    const e = envio.current;
    e.espera = 0;
    const r = lotesNuevos(guardado.valor.v, e.trazos, e.enviados);
    e.enviados = r.enviados;
    r.lotes.forEach((m) => vivo.current(m));
  };
  const cambiar = (nuevos: Trazo[], que: 'punto' | 'fin' | 'otro') => {
    let tz = recortar(nuevos);
    /* Solo con el dedo levantado: cambiar el dibujo a medias cortaría el trazo. */
    const menos = que === 'fin' ? aligerar(tz) : tz;
    const cambiado = menos !== tz;
    tz = menos;
    envio.current.trazos = tz;
    setTrazos(tz);
    if (que === 'otro' || cambiado) { entero(); return; }
    if (!envio.current.espera) envio.current.espera = window.setTimeout(lotes, CADA);
    if (que === 'fin') guardar();
  };

  /* Al empezar, al recargar y cada vez que vuelve la conexión. */
  useEffect(entero, [conexion]);
  useEffect(() => {
    alMarcar('Dibuja');
    return () => clearTimeout(envio.current.espera);
  }, []);

  return (
    <div class={`gg-movil gg-dibuja${practica ? ' gg-practica' : ''}`}>
      {!practica && <Reloj pasado={Date.now() - guardado.valor.desde} />}
      <p class="gg-toca">Dibuja <b>{palabra.charAt(0).toLowerCase() + palabra.slice(1)}</b></p>
      <div class="gg-hoja">
        <Papel trazos={trazos} color={color} grosor={GRUESOS[grosor]!} colores={COLORES} alCambiar={cambiar} />
      </div>
      <div class="gg-fila gg-colores">
        {COLORES.map((c, i) => (
          <button type="button" key={c} class={i === color ? 'si' : ''} aria-label={NOMBRES_COLOR[i]} aria-pressed={i === color}
            style={{ background: c }} onClick={() => setColor(i)} />
        ))}
      </div>
      <div class="gg-fila gg-utiles">
        {ANCHOS.map((n, i) => (
          <button type="button" key={n} class={`gg-grueso${i === grosor ? ' si' : ''}`} aria-label={n} aria-pressed={i === grosor} onClick={() => setGrosor(i)}>
            <i style={{ background: COLORES[color] }} class={`gg-punta${i}`} />
          </button>
        ))}
        <button type="button" disabled={!trazos.length} onClick={() => cambiar(trazos.slice(0, -1), 'otro')}>Deshacer</button>
        <button type="button" disabled={!trazos.length} onClick={() => cambiar([], 'otro')}>Borrar todo</button>
      </div>
    </div>
  );
}

/* El dibujo de la práctica, que se traza solo. */
function SeDibuja({ trazos }: { trazos: Trazo[] }) {
  const { lienzo, pinta } = useTinta();
  useEffect(() => {
    const total = trazos.reduce((n, t) => n + t.p.length / 2, 0);
    const desde = performance.now();
    let cuadro = 0;
    const paso = (ahora: number) => {
      let quedan = Math.max(1, Math.round((total * Math.max(0, ahora - desde)) / 5000));
      const vistos: Trazo[] = [];
      for (const t of trazos) {
        if (quedan <= 0) break;
        vistos.push({ c: t.c, g: t.g, p: t.p.slice(0, quedan * 2) });
        quedan -= t.p.length / 2;
      }
      pinta(0, vistos);
      if (quedan < 0 || vistos.length < trazos.length) cuadro = requestAnimationFrame(paso);
    };
    cuadro = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(cuadro);
  }, [trazos]);
  return <div class="gg-muestra"><canvas ref={lienzo} width={400} height={400} /></div>;
}

/* Con el teclado abierto se quita lo de alrededor, y con muy poco sitio también la muestra (garabatos.css).
   Lo que queda a la vista lo dice visualViewport: en iOS el teclado no encoge la página. */
function teclado(campo: HTMLElement | null) {
  const alto = window.visualViewport ? window.visualViewport.height : window.innerHeight;
  const abierto = !!campo && document.activeElement === campo && alto < 450;
  document.body.classList.toggle('gg-teclado', abierto);
  document.body.classList.toggle('gg-poco', abierto && alto < 340);
  if (!abierto) return;
  /* Arriba del todo, que iOS desplaza la página para enseñar el campo. */
  window.scrollTo(0, 0);
  const cuerpo = campo!.closest('.cuerpo');
  if (cuerpo) cuerpo.scrollTop = 0;
}
/* autocorrect no está en los tipos. */
const SIN_AYUDAS = { autocomplete: 'off', autocorrect: 'off', autocapitalize: 'off', spellcheck: false } as {};

/** Adivinar: escribiendo o, con ayuda, con seis botones. Lo hecho se guarda: recargar no quita las falladas, la espera ni da más tiempo. */
function Adivina({ reto, ayuda, practica, partida, alTerminar, alMarcar, dibujo, alAcertar }: PropsMovil<Reto, Jugada> & { dibujo?: Trazo[]; alAcertar?(): void }) {
  const guardado = useMemo(() => recordado(partida, () => ({
    desde: Date.now(), orden: barajar(reto.opciones, Math.random), mal: [] as string[], hasta: 0, ms: 0,
  })), []);
  const [estado, setEstado] = useState(guardado.valor);
  const [texto, setTexto] = useState('');
  const [fin, setFin] = useState(false);
  const [, despertar] = useState(0);
  const campo = useRef<HTMLInputElement>(null);
  const avisado = useRef(false);
  const cambiar = (v: typeof estado) => { guardado.cambiar(v); setEstado(v); };
  const acabar = (j: Jugada | null) => {
    if (avisado.current) return;
    avisado.current = true;
    alTerminar(j);
  };
  const acertado = estado.ms > 0;
  const abre = practica ? 0 : estado.desde + ABREN;
  const cerrados = ayuda && Date.now() < abre;

  useEffect(() => {
    if (practica) return;
    if (guardado.valor.ms) { acabar({ ms: guardado.valor.ms }); return; }
    const t = window.setTimeout(() => {
      if (avisado.current) return;
      setFin(true);
      acabar(null);
    }, Math.max(0, guardado.valor.desde + DURA - Date.now()));
    return () => clearTimeout(t);
  }, []);
  useEffect(() => {
    if (!cerrados) return;
    const t = window.setTimeout(() => despertar((n) => n + 1), abre - Date.now());
    return () => clearTimeout(t);
  }, [cerrados]);
  /* Tras fallar, unos segundos sin tocar. */
  const dura = castigo(estado.mal.length, ayuda);
  const falta = Math.max(0, Math.min(dura, estado.hasta - Date.now()));
  useEffect(() => {
    if (!falta) return;
    const t = window.setTimeout(() => despertar((n) => n + 1), falta);
    return () => clearTimeout(t);
  }, [estado.hasta]);
  const mirar = () => teclado(campo.current);
  useEffect(() => {
    const vista = window.visualViewport;
    if (vista) vista.addEventListener('resize', mirar);
    window.addEventListener('resize', mirar);
    return () => {
      if (vista) vista.removeEventListener('resize', mirar);
      window.removeEventListener('resize', mirar);
      teclado(null);
    };
  }, []);
  useEffect(() => {
    if (!acertado && !fin) return;
    campo.current?.blur();
    teclado(null);
  }, [acertado, fin]);

  const elegir = (palabra: string) => {
    const v = guardado.valor, ahora = Date.now();
    if (v.ms || fin || ahora < v.hasta || v.mal.indexOf(palabra) >= 0 || (ayuda && ahora < abre)) return;
    setTexto('');
    if (palabra !== reto.palabra) {
      cambiar({ ...v, mal: v.mal.concat(palabra), hasta: ahora + castigo(v.mal.length + 1, ayuda) });
      return;
    }
    const ms = Math.max(1, Math.min(DURA, ahora - v.desde));
    cambiar({ ...v, ms });
    if (!practica) alMarcar('¡Lo sabe!');
    alAcertar?.();
    acabar({ ms });
  };
  /* El teclado tarda un poco en salir. */
  const escribiendo = () => { mirar(); window.setTimeout(mirar, 300); };

  const lista = ayuda ? estado.orden : buscar(texto, estado.mal);
  const dice = acertado ? `¡Sí! ${reto.palabra}` : fin ? 'Se ha acabado el tiempo' : falta ? 'No era. Espera…'
    : cerrados ? 'Los botones se abren enseguida' : ayuda ? '¿Qué está dibujando?'
    : texto.trim() && !lista.length ? 'No está en la lista' : '';
  return (
    <div class={`gg-movil gg-adivina${practica ? ' gg-practica' : ''}`}>
      {!practica && <Reloj pasado={Date.now() - estado.desde} />}
      {dibujo && <SeDibuja trazos={dibujo} />}
      {!ayuda && (
        <input ref={campo} class="gg-campo" type="text" {...SIN_AYUDAS} value={texto} maxLength={30} disabled={acertado || fin}
          placeholder="¿Qué es? Escribe" aria-label="¿Qué está dibujando?"
          onInput={(e) => setTexto(e.currentTarget.value)} onFocus={escribiendo} onBlur={() => teclado(null)}
          onKeyDown={(e) => { if (e.key === 'Enter' && lista.length === 1) elegir(lista[0]!); }} />
      )}
      <p class={`gg-dice${acertado ? ' gg-bien' : ''}`} aria-live="polite">{dice}</p>
      <div class="gg-castigo" aria-hidden="true">
        {falta > 0 && !acertado && <i key={estado.hasta} style={{ animationDuration: `${dura}ms`, animationDelay: `-${dura - falta}ms` }} />}
      </div>
      {/* Sin que el campo pierda el foco: si se cierra el teclado, el botón se mueve y el toque falla. */}
      <div class={`gg-palabras${ayuda ? ' gg-pocas' : ''}${falta ? ' gg-quieto' : ''}`} onMouseDown={(e) => e.preventDefault()}>
        {!acertado && !fin && lista.map((p) => (
          <button type="button" key={p} disabled={cerrados || estado.mal.indexOf(p) >= 0}
            class={estado.mal.indexOf(p) >= 0 ? 'gg-mala' : ''} aria-disabled={!!falta} onClick={() => elegir(p)}>
            <span>{corta(p)}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function Practica(props: PropsMovil<Reto, Jugada>) {
  const [vuelta, setVuelta] = useState(0);
  const [hecho, setHecho] = useState(false);
  const m = useMemo(() => muestra(props.reto, Math.random), [vuelta]);
  return (
    <div class="gg-ensayo" key={vuelta}>
      <Adivina {...props} reto={m.reto} dibujo={m.trazos} alAcertar={() => setHecho(true)} />
      {hecho && <button type="button" class="gg-otra" onClick={() => { setHecho(false); setVuelta(vuelta + 1); }}>Otra vez</button>}
    </div>
  );
}

function Movil(props: PropsMovil<Reto, Jugada>) {
  if (props.protagonista) return <Dibujante {...props} />;
  return props.practica ? <Practica {...props} /> : <Adivina {...props} />;
}

function Pantalla({ vivo, protagonista }: PropsPantalla<Reto>) {
  const { lienzo, pinta } = useTinta();
  const [desde] = useState(() => performance.now());
  useEffect(() => {
    const l: Lienzo = lienzoVacio();
    let cuadro = 0;
    const dejar = vivo((d) => {
      if (!validaVivo(d)) return;
      juntar(l, d);
      cuadro = cuadro || requestAnimationFrame(() => {
        cuadro = 0;
        pinta(l.v, l.tz);
      });
    });
    return () => { cancelAnimationFrame(cuadro); dejar(); };
  }, []);
  return (
    <div class="gg-pantalla">
      <p class="gg-quien">{protagonista ? <>Dibuja <b>{protagonista.nombre}</b></> : '¿Qué es?'}</p>
      <div class="gg-marco"><canvas ref={lienzo} width={800} height={800} /></div>
      <Reloj pasado={performance.now() - desde} />
    </div>
  );
}

/* Enseña qué hacer: uno dibuja con el dedo y los demás escriben una letra y tocan la palabra. Todo en CSS. */
function Demo() {
  return (
    <div class="gg-demo" aria-hidden="true">
      <div class="gg-escena">
        <div class="gg-marco">
          <svg viewBox="0 0 100 100" fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="3.5">
            <ellipse class="gg-p1" cx="43" cy="50" rx="27" ry="18" stroke="#2f6fed" />
            <path class="gg-p2" d="M70 50l18-14v28z" stroke="#2f6fed" />
            <g class="gg-p3"><circle cx="30" cy="45" r="2.5" stroke="#17324d" /><path d="M18 56q7 5 13 1" stroke="#e5484d" /></g>
          </svg>
          <svg class="gg-lapiz" viewBox="0 0 40 40"><path d="M2 38l4-12L28 4l8 8-22 22z" fill="#ffb22e" stroke="#17324d" stroke-width="3" stroke-linejoin="round" /><path d="M2 38l4-12 8 8z" fill="#ffd9b3" stroke="#17324d" stroke-width="3" stroke-linejoin="round" /></svg>
        </div>
        <div class="gg-elige">
          <em><span>p</span></em>
          <div><b>Pato</b><b class="gg-esta">Pez<i /></b><b>Pizza</b></div>
        </div>
      </div>
    </div>
  );
}

export const juego: Juego<Reto, Jugada> = { ...puro, Movil, Pantalla, Demo };
