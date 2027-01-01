/* El creador de personajes: elegir uno hecho o crear el propio en diez pasos.
   El 3D (modelo.ts) solo se descarga al hacer falta y se cierra al terminar. */
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { imagen, importar } from '../version.ts';
import { HECHOS, imagenDe } from './hechos.ts';
import type { Estudio } from './modelo.ts';
import type { Personaje, Rasgos } from './tipos.ts';
import './creador.css';

type Modelo = typeof import('./modelo.ts');
type Lista = keyof Modelo['OP'];
type Apartado = Lista | 'piel' | 'colorPelo';
type Color = 'piel' | 'colorPelo' | 'colorRopa';

const PASOS: [Apartado, string][] = [
  ['piel', 'Color de piel'], ['ojos', 'Ojos'], ['nariz', 'Nariz'], ['boca', 'Boca'], ['barba', 'Barba'],
  ['pelo', 'Peinado'], ['colorPelo', 'Color de pelo'], ['gorro', 'Sombrero'], ['ropa', 'Ropa'], ['extra', 'Extras'],
];
/* Acercamiento y altura de cada miniatura. */
const ENCUADRE: Record<Lista, [number, number]> = {
  ojos: [1.9, .12], nariz: [1.9, .12], boca: [1.9, .12], barba: [1.5, .02], pelo: [1.2, .06],
  gorro: [1, .05], ropa: [1.95, -.52], extra: [1.5, .1],
};

function copia(c: HTMLCanvasElement, s: HTMLCanvasElement, z = 1, dy = 0) {
  const x = c.getContext('2d');
  if (!x) return;
  const w = c.width, h = c.height, k = Math.max(w / 380, h / 460) * z;
  x.clearRect(0, 0, w, h);
  x.drawImage(s, (w - 380 * k) / 2, (h - 460 * k) / 2 + dy * h, 380 * k, 460 * k);
}

/** La imagen que se guarda. Safari antiguo no sabe crear WebP: va en PNG y a la mitad, para que pese poco. */
function foto(s: HTMLCanvasElement): string {
  const c = document.createElement('canvas');
  const pinta = (w: number, h: number) => {
    c.width = w;
    c.height = h;
    c.getContext('2d')!.drawImage(s, 0, 0, w, h);
  };
  pinta(380, 460);
  const webp = c.toDataURL('image/webp', .88);
  if (webp.indexOf('data:image/webp') === 0) return webp;
  pinta(190, 230);
  return c.toDataURL('image/png');
}

/** Vuelve a lanzar una animación de CSS. */
function anima(el: Element | null, clase: string) {
  if (!el) return;
  el.classList.remove('cr-bote', 'cr-entra-der', 'cr-entra-izq');
  void (el as HTMLElement).offsetWidth;
  el.classList.add(clase);
}

export function Creador(props: { inicial?: Personaje; alTerminar(p: Personaje): void; alVolver?(): void }) {
  const [pantalla, setPantalla] = useState<'inicio' | 'hechos' | 'pasos'>('inicio');
  const [paso, setPaso] = useState(0);
  const [rasgos, setRasgos] = useState<Rasgos | null>(null);
  const [menu, setMenu] = useState(false);
  const [espera, setEspera] = useState(false);
  const [error, setError] = useState(false);

  const modelo = useRef<Modelo | null>(null);
  const estudio = useRef<Estudio | null>(null);
  const vivo = useRef(true);
  const turno = useRef(0); // la animación de las miniaturas en marcha
  const sentido = useRef(1);
  const grande = useRef<HTMLCanvasElement>(null);
  const opciones = useRef<HTMLDivElement>(null);
  const abre = useRef<HTMLButtonElement>(null);
  const hoja = useRef<HTMLDivElement>(null);

  const taller = () => (estudio.current ??= modelo.current!.estudio());
  const cierra = () => {
    cancelAnimationFrame(turno.current);
    estudio.current?.cierra();
    estudio.current = null;
  };

  async function cargar(): Promise<Modelo | null> {
    setEspera(true);
    try {
      modelo.current ??= await importar(() => import('./modelo.ts'));
      if (!vivo.current) return null;
      taller();
      setError(false);
      return modelo.current;
    } catch {
      if (vivo.current) {
        setError(true);
        setPantalla('inicio');
      }
      return null;
    } finally {
      if (vivo.current) setEspera(false);
    }
  }

  async function personalizar(base?: Personaje) {
    const m = await cargar();
    if (!m) return;
    const de = base?.tipo === 'propio' ? base.rasgos : m.PRE.find((p) => p.n === base?.nombre)?.a;
    sentido.current = 1;
    setRasgos({ ...m.BASE, ...de });
    setPaso(0);
    setPantalla('pasos');
    if (base) setMenu(true);
  }

  function terminar(a: Rasgos) {
    cancelAnimationFrame(turno.current);
    const e = taller();
    const quieto = foto(e.pinta(a));
    const salto = foto(e.pinta(a, { pose: { arriba: 1, paso: 1 } }));
    cierra();
    setMenu(false);
    props.alTerminar({ tipo: 'propio', rasgos: a, quieto, salto });
  }

  const alAzar = async () => {
    const m = await cargar();
    if (m) terminar(m.azar());
  };

  const ir = (n: number) => {
    sentido.current = n < paso ? -1 : 1;
    setPaso(n);
  };

  const cierraMenu = () => {
    setMenu(false);
    abre.current?.focus();
  };

  const elige = (cambio: Partial<Rasgos>) => {
    setRasgos({ ...rasgos!, ...cambio });
    anima(grande.current, 'cr-bote');
  };

  useEffect(() => {
    vivo.current = true;
    if (props.inicial) void personalizar(props.inicial);
    return () => {
      vivo.current = false;
      cierra();
    };
  }, []);

  /* El muñeco grande. */
  useLayoutEffect(() => {
    if (pantalla === 'pasos' && rasgos && grande.current) copia(grande.current, taller().pinta(rasgos), 1.14, .07);
  }, [pantalla, rasgos]);

  useLayoutEffect(() => {
    const o = opciones.current;
    if (pantalla !== 'pasos' || !o) return;
    o.scrollTop = 0;
    anima(o, sentido.current > 0 ? 'cr-entra-der' : 'cr-entra-izq');
  }, [pantalla, paso]);

  /* Las miniaturas, de una en una. Solo cambian al entrar en un paso o con el color de la ropa. */
  const apartado = PASOS[paso][0];
  useLayoutEffect(() => {
    if (pantalla !== 'pasos' || !rasgos || apartado === 'piel' || apartado === 'colorPelo') return;
    const cola = Array.from(opciones.current!.querySelectorAll('canvas'));
    const pinta = () => {
      const c = cola.shift();
      if (!c) return;
      const a = { ...rasgos, ...(apartado === 'pelo' ? { gorro: 'nada' } : {}), [apartado]: c.getAttribute('data-v') };
      copia(c, taller().pinta(a), ...ENCUADRE[apartado]);
      turno.current = requestAnimationFrame(pinta);
    };
    turno.current = requestAnimationFrame(pinta);
    return () => cancelAnimationFrame(turno.current);
  }, [pantalla, paso, rasgos?.colorRopa]);

  /* Menú de apartados: el foco entra, no se sale y Escape lo cierra. */
  useEffect(() => {
    if (!menu) return;
    const h = hoja.current!;
    (h.querySelector<HTMLButtonElement>('[aria-current]') ?? h.querySelector('button'))?.focus();
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Esc') {
        e.preventDefault();
        cierraMenu();
      } else if (e.key === 'Tab') {
        const b = Array.from(h.querySelectorAll('button'));
        const primero = b[0], ultimo = b[b.length - 1];
        const fuera = !h.contains(document.activeElement);
        if (fuera || document.activeElement === (e.shiftKey ? primero : ultimo)) {
          e.preventDefault();
          (e.shiftKey ? ultimo : primero).focus();
        }
      }
    };
    document.addEventListener('keydown', tecla);
    return () => document.removeEventListener('keydown', tecla);
  }, [menu]);

  function colores(k: Color, paleta: string[]) {
    return (
      <div class={k === 'colorRopa' ? 'cr-pal cr-pal-chica' : 'cr-pal'}>
        {paleta.map((color, n) => (
          <button type="button" key={k + n} style={{ background: color }} aria-label={`Color ${n + 1}`}
            aria-pressed={rasgos![k] === n} onClick={() => elige({ [k]: n })} />
        ))}
      </div>
    );
  }

  function contenido(m: Modelo, a: Rasgos) {
    if (apartado === 'piel') return colores('piel', m.PIEL);
    if (apartado === 'colorPelo') return colores('colorPelo', m.PELO);
    return (
      <div key={apartado}>
        {apartado === 'ropa' && colores('colorRopa', m.ROPA)}
        <div class="cr-rej">
          {m.OP[apartado].map((v) => (
            <button type="button" class="cr-op" key={`${apartado} ${v}`} aria-pressed={a[apartado] === v}
              onClick={() => elige({ [apartado]: v })}>
              <canvas width="200" height="200" data-v={v} aria-hidden="true" />
              <span>{v === 'nada' ? (apartado === 'gorro' ? 'sin sombrero' : 'sin extras') : v}</span>
            </button>
          ))}
        </div>
      </div>
    );
  }

  const figura = (src: string) => <img src={src} alt="" width="380" height="460" />;
  const ultimo = paso === PASOS.length - 1;

  return (
    <div class={espera ? 'cr cr-espera' : 'cr'} aria-busy={espera}>
      {pantalla === 'inicio' && (
        <div class="cr-pan cr-inicio" key="inicio">
          <h1>¿Quién vas a ser?</h1>
          <button type="button" class="cr-elige" onClick={() => setPantalla('hechos')}>
            <span class="cr-tres">
              {['Pirata', 'Reina', 'Mago'].map((nombre) => figura(imagenDe({ tipo: 'hecho', nombre }, 'quieto')))}
            </span>
            Elegir uno hecho
          </button>
          <button type="button" class="cr-elige cr-mio" onClick={() => void personalizar()}>
            <span class="cr-uno">{figura(imagen('base'))}</span>
            Crear el mío
          </button>
          {error && <p role="alert">Este navegador no puede dibujar el personaje. Elige uno hecho.</p>}
          {props.alVolver && (
            <div class="cr-fila"><button type="button" class="cr-gr" onClick={() => props.alVolver!()}>Atrás</button></div>
          )}
        </div>
      )}

      {pantalla === 'hechos' && (
        <div class="cr-pan" key="hechos">
          <h2>Elige uno</h2>
          <div class="cr-roll">
            <div class="cr-rej">
              {HECHOS.map((nombre) => (
                <button type="button" class="cr-op" key={nombre}
                  onClick={() => { cierra(); props.alTerminar({ tipo: 'hecho', nombre }); }}>
                  {figura(imagenDe({ tipo: 'hecho', nombre }, 'quieto'))}
                  <span>{nombre}</span>
                </button>
              ))}
              <button type="button" class="cr-op" onClick={() => void alAzar()}>
                <b aria-hidden="true"><span>?</span></b>
                <span>Al azar</span>
              </button>
            </div>
          </div>
          <div class="cr-fila"><button type="button" class="cr-gr" onClick={() => setPantalla('inicio')}>Atrás</button></div>
        </div>
      )}

      {pantalla === 'pasos' && rasgos && (
        <div class="cr-pan" key="pasos" aria-hidden={menu}>
          <button type="button" class="cr-abre" ref={abre} aria-haspopup="dialog" onClick={() => setMenu(true)}>
            <svg viewBox="0 0 22 18" aria-hidden="true">
              <path d="M2 2h18M2 9h18M2 16h18" stroke="currentColor" stroke-width="4" stroke-linecap="round" />
            </svg>
            <span>{PASOS[paso][1]}</span>
            <small>{paso + 1} de {PASOS.length}</small>
          </button>
          <div class="cr-barra"><i style={{ transform: `scaleX(${(paso + 1) / PASOS.length})` }} /></div>
          <div class="cr-vista"><canvas ref={grande} width="570" height="690" role="img" aria-label="Tu personaje" /></div>
          <div class="cr-roll" ref={opciones}>{contenido(modelo.current!, rasgos)}</div>
          <div class="cr-fila">
            <button type="button" class="cr-gr" onClick={() => (paso ? ir(paso - 1) : setPantalla('inicio'))}>Atrás</button>
            <button type="button" class="cr-gr cr-si" onClick={() => (ultimo ? terminar(rasgos) : ir(paso + 1))}>
              {ultimo ? 'Terminar' : 'Siguiente'}
            </button>
          </div>
        </div>
      )}

      {menu && rasgos && (
        <div class="cr-velo" onClick={(e) => e.target === e.currentTarget && cierraMenu()}>
          <div class="cr-menu" ref={hoja} role="dialog" aria-modal="true" aria-label="Ir a un apartado">
            <h2>Ir a</h2>
            <div class="cr-lista">
              {PASOS.map(([k, titulo], n) => (
                <button type="button" key={k} aria-current={n === paso ? 'step' : undefined}
                  onClick={() => { ir(n); cierraMenu(); }}>
                  <i>{n + 1}</i>{titulo}
                </button>
              ))}
            </div>
            <div class="cr-fila">
              <button type="button" class="cr-gr" onClick={cierraMenu}>Cerrar</button>
              <button type="button" class="cr-gr cr-si" onClick={() => terminar(rasgos)}>Terminar</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
