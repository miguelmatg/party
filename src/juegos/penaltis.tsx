/* «Penaltis»: se elige en secreto en el móvil y se ve, tiro a tiro, en la tele. */
import type { ComponentType } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import {
  CORRE_MS, ELIGE_MS, MARCA_MS, PARAR, TIRO_MS, TIROS, VUELA_MS, cuantos, horario, penaltis, tiros,
  type Hueco, type Jugada, type Reto,
} from './penaltis-reglas.ts';
import type { Juego, PropsMovil, PropsPantalla } from './tipos.ts';
import { recordado } from './guardado.ts';
import { Feria } from '../feria.tsx';
import { Gradas } from './gradas.tsx';
import { sonar } from '../sonido/sonido.ts';
import './penaltis.css';

const O = '#17324d', CREMA = '#fff8e6';
const HUECOS: Hueco[] = [0, 1, 2];
const LADOS = ['Izquierda', 'Centro', 'Derecha'];

function Balon() {
  return (
    <svg class="pe-balon" viewBox="0 0 40 40" aria-hidden="true">
      <circle cx="20" cy="20" r="17" fill="#fff" stroke={O} stroke-width="3.5" />
      <g fill={O} stroke={O} stroke-width="2" stroke-linejoin="round">
        <path d="M20 13l7 5-3 8h-8l-3-8z" /><path d="M20 4l4 3-4 2-4-2zM35 16l-1 6-3-4 1-5zM5 16l1 6 3-4-1-5zM29 33l-6 3 1-5 5-2zM11 33l6 3-1-5-5-2z" />
      </g>
    </svg>
  );
}

function Guante() {
  return (
    <svg class="pe-guante" viewBox="0 0 40 40" aria-hidden="true">
      <path d="M11 36v-8L4 19q-1-6 5-3l3 4V8q3-4 5 0v9-12q3-4 6 0v12-10q3-4 5 0v11-6q4-3 5 1v13l-4 7v3z" fill="#ffcf3f" stroke={O} stroke-width="3" stroke-linejoin="round" />
    </svg>
  );
}

const Flecha = ({ h }: { h: Hueco }) => (
  <svg class="pe-flecha" viewBox="0 0 24 24" aria-label={LADOS[h]}>
    <path d="M12 3l9 10h-5v8H8v-8H3z" transform={`rotate(${(h - 1) * 70} 12 12)`} fill={CREMA} stroke={O} stroke-width="2.6" stroke-linejoin="round" />
  </svg>
);

/* La portería de frente: postes, larguero y red. */
function Porteria() {
  return (
    <svg class="pe-porteria" viewBox="0 0 320 150" preserveAspectRatio="none" aria-hidden="true">
      <path d="M12 12h296v136H12z" fill="rgba(23,50,77,.28)" />
      <path d="M12 34h296M12 56h296M12 78h296M12 100h296M12 122h296M34 12v136M56 12v136M78 12v136M100 12v136M122 12v136M144 12v136M166 12v136M188 12v136M210 12v136M232 12v136M254 12v136M276 12v136" stroke={CREMA} stroke-width="1.6" opacity=".5" fill="none" />
      <path d="M10 150V10h300v140" fill="none" stroke={O} stroke-width="18" stroke-linejoin="round" />
      <path d="M10 150V10h300v140" fill="none" stroke="#fff" stroke-width="9" stroke-linejoin="round" />
    </svg>
  );
}

/* ---------- Móvil ---------- */

interface Marcha { desde: number; v: Hueco[]; fin: boolean }

function Eleccion({ partida, practica, papel, alTerminar, alMarcar, conexion, otra }: PropsMovil<Reto, Jugada> & { otra(): void }) {
  const para = papel?.equipo === 0;
  const n = papel ? Math.max(1, papel.tamanos[1]) : 1;
  const total = para || !papel ? TIROS : cuantos(n, papel.indice);
  const [memoria] = useState(() => recordado<Marcha>(partida, () => ({ desde: Date.now(), v: [], fin: false })));
  const [, setTic] = useState(0);
  const avisado = useRef(false);
  const { desde, v } = memoria.valor;
  const pasado = Date.now() - desde;
  const fin = memoria.valor.fin || (!practica && pasado >= ELIGE_MS);
  const poner = (v: Hueco[], fin = false) => {
    memoria.cambiar({ desde, v, fin });
    setTic((t) => t + 1);
  };

  useEffect(() => {
    if (fin) {
      if (!avisado.current) {
        avisado.current = true;
        alTerminar(v.length ? v : null);
      }
      return;
    }
    if (practica) return;
    const t = window.setTimeout(() => setTic((t) => t + 1), (ELIGE_MS - pasado) % 1000 || 1000);
    return () => clearTimeout(t);
  });
  useEffect(() => alMarcar(fin ? 'Listo' : `${v.length} de ${total}`), [v.length, fin, conexion]);

  const pon = (h: Hueco) => { if (!fin && v.length < total) poner(v.concat(h)); };
  const lleno = v.length >= total;
  const quedan = Math.max(0, Math.ceil((ELIGE_MS - pasado) / 1000));
  /* El número de cada tiro de la tanda. */
  const numero = (i: number) => (para || !papel ? i + 1 : i * n + papel.indice + 1);

  return (
    <div class={`pe-movil${para ? ' pe-para' : ''}`}>
      <p class="pe-que">
        {para ? <Guante /> : <Balon />}
        <span>{fin ? '¡Hecho!' : para ? '¿Adónde te lanzas?' : '¿Adónde chutas?'}</span>
        {!practica && !fin && <b class={quedan <= 5 ? 'pe-prisa' : ''}>{quedan}</b>}
      </p>
      <div class="pe-arco">
        <Porteria />
        <div class="pe-huecos">
          {HUECOS.map((h) => (
            <button type="button" key={h} aria-label={LADOS[h]} disabled={fin || lleno} onClick={() => pon(h)}>
              <Flecha h={h} />
              {para ? <Guante /> : <Balon />}
            </button>
          ))}
        </div>
      </div>
      <ol class="pe-lista">
        {Array.from({ length: total }, (_, i) => (
          <li key={i} class={i === v.length && !fin ? 'pe-ahora' : v[i] === undefined ? '' : 'pe-puesto'}>
            <small>{numero(i)}.º</small>
            {v[i] !== undefined ? <Flecha h={v[i]!} /> : <i>{fin ? '?' : ''}</i>}
          </li>
        ))}
      </ol>
      <p class="pe-nota">{fin ? (lleno ? 'Mira la pantalla' : 'Lo que falta, al azar') : para ? 'Para dos y ganas' : 'Que no te la paren'}</p>
      <div class="pe-botones">
        {fin
          ? practica && <button type="button" class="pe-listo" onClick={otra}>Otra vez</button>
          : (
            <>
              <button type="button" class="pe-borrar" disabled={!v.length} onClick={() => poner(v.slice(0, -1))}>Borrar</button>
              <button type="button" class="pe-listo" disabled={!lleno} onClick={() => poner(v, true)}>¡Listo!</button>
            </>
          )}
      </div>
    </div>
  );
}

function Movil(props: PropsMovil<Reto, Jugada>) {
  const [vez, setVez] = useState(0);
  return <Eleccion key={vez} {...props} otra={() => setVez(vez + 1)} />;
}

/* ---------- Pantalla y demostración ---------- */

interface Quien { id: string; nombre: string; imagen: string }
type Equipos = [Quien[], Quien[]];

function Cartel({ titulo, gente, icono: Icono }: { titulo: string; gente: Quien[]; icono: ComponentType }) {
  return (
    <div class="pe-cartel">
      <p><Icono />{titulo}</p>
      <div>
        {gente.map((j) => (
          <figure key={j.id}><img src={j.imagen} alt="" /><figcaption>{j.nombre}</figcaption></figure>
        ))}
      </div>
    </div>
  );
}

/* La portería vacía y, a los lados, quién para y quién tira. */
function Pantalla({ equipos }: PropsPantalla<Reto> & { equipos?: Equipos }) {
  return (
    <div class="pe-pantalla">
      {equipos && <Cartel titulo="Para" gente={equipos[0]} icono={Guante} />}
      <div class="pe-campo">
        <Porteria />
        <b class="pe-duda">?</b>
        <div class="pe-punto"><Balon /></div>
      </div>
      {equipos && <Cartel titulo={equipos[1].length > 1 ? 'Tiran' : 'Tira'} gente={equipos[1]} icono={Balon} />}
    </div>
  );
}

/* Un dedo elige un hueco, el balón va y el guante se va a otro. Todo en CSS. */
function Demo(_: PropsPantalla<Reto>) {
  return (
    <div class="pe-demo" aria-hidden="true">
      <div class="pe-campo">
        <Porteria />
        <div class="pe-d-flechas"><Flecha h={0} /><Flecha h={1} /><Flecha h={2} /></div>
        <div class="pe-d-guante"><Guante /></div>
        <div class="pe-punto pe-d-balon"><Balon /></div>
        <svg class="pe-d-dedo" viewBox="0 0 40 52"><path d="M14 50L4 32q0-6 7-2l4 5V7q4-7 9 0v18q12 0 13 7v8l-5 10z" fill="#ffd9b3" stroke={O} stroke-width="3.5" stroke-linejoin="round" /></svg>
      </div>
    </div>
  );
}

/* ---------- Revelado ---------- */

type Fase = 'entra' | 'espera' | 'corre' | 'vuela' | 'marca' | 'final';

interface PropsRevelado {
  reto: Reto;
  jugadas: (Parameters<typeof tiros>[0][number] & { nombre: string; imagen: string })[];
  desenlace: { gana: 0 | 1 };
}

/* La imagen de saltar de un personaje hecho está al lado de la de estar quieto; la de uno propio no
   llega, y entonces salta con la de siempre. */
const saltando = (imagen: string) => imagen.replace(/\/p-([a-z]+\.webp)/, '/s-$1');

function Revelado({ reto, jugadas, desenlace }: PropsRevelado) {
  const [lista] = useState(() => tiros(jugadas, reto));
  const [paso, setPaso] = useState<{ i: number; fase: Fase }>({ i: 0, fase: 'entra' });

  useEffect(() => {
    const esperas: number[] = [];
    const luego = (ms: number, hacer: () => void) => esperas.push(window.setTimeout(hacer, ms));
    let fin = 0;
    horario(lista).forEach(({ empieza, extra }, i) => {
      const en = (ms: number, fase: Fase) => luego(empieza + ms, () => setPaso({ i, fase }));
      const gol = lista[i]!.gol;
      en(0, 'espera');
      /* El redoble: cada vez más agudo hasta que arranca. */
      const golpes = extra ? 5 : 3;
      for (let k = 0; k < golpes; k++) luego(empieza + (k * (CORRE_MS + extra)) / golpes, () => sonar('cuenta', { tono: 0.6 + k * 0.1, volumen: 0.6 }));
      en(CORRE_MS + extra, 'corre');
      luego(empieza + CORRE_MS + extra, () => sonar('paso'));
      luego(empieza + CORRE_MS + extra + 220, () => sonar('paso', { tono: 1.2 }));
      en(VUELA_MS + extra, 'vuela');
      luego(empieza + VUELA_MS + extra, () => sonar('toque', { tono: 0.6 }));
      en(MARCA_MS + extra, 'marca');
      luego(empieza + MARCA_MS + extra, () => sonar(gol ? 'gana' : 'hecho'));
      fin = empieza + extra + TIRO_MS;
    });
    luego(fin, () => {
      setPaso({ i: lista.length - 1, fase: 'final' });
      sonar('copa');
    });
    return () => esperas.forEach(clearTimeout);
  }, []);

  const { i, fase } = paso;
  const t = lista[i]!;
  const portero = jugadas.filter((j) => j.papel.equipo === 0)[0];
  const tiradores = jugadas.filter((j) => j.papel.equipo === 1).sort((a, b) => a.papel.indice - b.papel.indice);
  const tirador = jugadas.filter((j) => j.papel.equipo === 1 && j.papel.indice === t.de)[0] ?? tiradores[0];
  const vistos = lista.slice(0, fase === 'marca' || fase === 'final' ? i + 1 : i);
  const paradas = vistos.filter((x) => !x.gol).length;
  const vuela = fase === 'vuela' || fase === 'marca' || fase === 'final';
  const marca = fase === 'marca' || fase === 'final';
  const corre = fase === 'corre' || vuela;
  const ganan = desenlace.gana === 0 ? (portero ? [portero] : []) : tiradores;
  const titular = ganan.length === 1 ? `¡Gana ${ganan[0]!.nombre}!` : ganan.length ? '¡Ganan quienes tiran!' : '';
  const clases = [
    'pe-rev', `pe-${fase}`, `pe-t${t.tira}`, `pe-k${t.para}`, t.gol ? 'pe-gol' : 'pe-parada',
    corre ? 'pe-ya' : '', vuela ? 'pe-volando' : '', marca ? 'pe-marcado' : '',
  ].join(' ');

  return (
    <div class={clases}>
      <Feria />
      <div class="pe-escenario">
        <Gradas clase="pe-gradas" />
        <div class="pe-cesped" />
        <div class="pe-marco"><Porteria /></div>

        <div class="pe-marcador">
          <ol>
            {Array.from({ length: TIROS }, (_, k) => {
              const x = vistos[k];
              return <li key={k} class={x ? (x.gol ? 'pe-fue-gol' : 'pe-fue-parada') : k === i && fase !== 'entra' && fase !== 'final' ? 'pe-toca' : ''}>{x ? (x.gol ? <Balon /> : <Guante />) : k + 1}</li>;
            })}
          </ol>
          <p class="pe-cuenta">
            <Guante />
            {Array.from({ length: PARAR }, (_, k) => <i key={k} class={k < paradas ? 'pe-llena' : ''} />)}
          </p>
        </div>

        {fase === 'entra' && <p class="pe-rotulo pe-grande" key="entra">¡Penaltis!</p>}
        {(fase === 'espera' || fase === 'corre') && (
          <p class="pe-rotulo" key={`e${i}`}>
            Tira {tirador?.nombre}
            <span class="pe-puntos"><i /><i /><i /></span>
          </p>
        )}
        {fase === 'marca' && <p class={`pe-rotulo pe-grande ${t.gol ? 'pe-rojo' : 'pe-verde'}`} key={`m${i}`}>{t.gol ? '¡Gol!' : '¡Parada!'}</p>}
        {fase === 'final' && <p class={`pe-rotulo pe-grande${titular.length > 12 ? ' pe-largo' : ''}`} key="fin">{titular}</p>}

        {portero && (
          <>
            <p class="pe-nombre pe-del-portero">{portero.nombre}</p>
            <div class="pe-portero" key={`p${i}`}>
              <img src={vuela ? saltando(portero.imagen) : portero.imagen} alt="" />
            </div>
          </>
        )}

        {tirador && (
          <div class="pe-tirador" key={`t${i}`}>
            <i class="pe-pies" />
            <div class="pe-trote"><img src={marca && t.gol ? saltando(tirador.imagen) : tirador.imagen} alt="" /></div>
          </div>
        )}

        <div class="pe-lanzado" key={`b${i}`}>
          <div class="pe-sombra"><i /></div>
          <div class="pe-bx"><div class="pe-by"><div class="pe-rebote"><Balon /></div></div></div>
        </div>
      </div>
    </div>
  );
}

export { penaltis };
export const juego: Juego<Reto, Jugada> = { ...penaltis, sinTerminar: 'Al azar', Movil, Pantalla, Demo, Revelado };
