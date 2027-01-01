/* Lo del modo Tablero en el móvil (docs/tablero.md): la tirada, el voto, la batalla y el final. */
import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { Vista, DelMovil } from '../partida/tipos.ts';
import type { Personaje } from '../personaje/tipos.ts';
import type { Batalla, Tablero as Datos } from '../tablero/tipos.ts';
import { PUEBLO } from '../tablero/pueblo.ts';
import { imagenDe } from '../personaje/hechos.ts';
import { tocarAviso } from '../juegos/eco-sonido.ts';
import './tablero.css';

type Jugador = Vista['jugadores'][number];
type Freno = { onClickCapture(e: Event): void };
/* Lo que ruedan los dados antes de enseñar lo que ha salido. */
const RODAR = 1200;
const PUNTOS_DADO = [[], [4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]];

export const monedasCon = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n)} ${Math.abs(n) === 1 ? 'moneda' : 'monedas'}`;

/** «Ana», «Ana y Eva»; uno mismo es «tú». */
function nombres(vista: Vista, ids: string[]): string {
  return ids.map((id) => (id === vista.yo ? 'tú' : vista.jugadores.find((j) => j.id === id)?.nombre ?? '?')).join(' y ');
}

/** En qué equipo estoy, o -1 si no peleo. */
export function miEquipo(vista: Vista): number {
  const b = vista.tab?.batalla;
  return b ? b.equipos[0].indexOf(vista.yo) >= 0 ? 0 : b.equipos[1].indexOf(vista.yo) >= 0 ? 1 : -1 : -1;
}

/** Contra quién peleo. */
export const contra = (vista: Vista, b: Batalla) => `Contra ${nombres(vista, b.equipos[miEquipo(vista) === 0 ? 1 : 0])}`;

const Moneda = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#ffcf3f" stroke="#17324d" stroke-width="2.5" /><circle cx="12" cy="12" r="5" fill="none" stroke="#b9860b" stroke-width="2" /></svg>
);
const Copa = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3h10v6a5 5 0 0 1-10 0zM7 5H3c0 4 2 5 4 5M17 5h4c0 4-2 5-4 5M10.500 14v4h3v-4M7 21h10v-3H7z" fill="#ffcf3f" stroke="#17324d" stroke-width="2" stroke-linejoin="round" /></svg>
);

function Dado({ n }: { n: number }) {
  return (
    <svg class="dado" viewBox="0 0 60 60">
      <rect x="3" y="3" width="54" height="54" rx="13" fill="#fff" stroke="#17324d" stroke-width="4" />
      {PUNTOS_DADO[n]!.map((p) => <circle key={p} cx={16 + (p % 3) * 14} cy={16 + Math.floor(p / 3) * 14} r="5.500" fill="#17324d" />)}
    </svg>
  );
}

function Dados({ a, b, ruedan }: { a: number; b: number; ruedan: boolean }) {
  const [cara, setCara] = useState(0);
  useEffect(() => {
    if (!ruedan || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const t = window.setInterval(() => setCara((c) => c + 1), 110);
    return () => clearInterval(t);
  }, [ruedan]);
  return (
    <div class={`dados${ruedan ? ' ruedan' : ''}`} role="img" aria-label={ruedan ? 'Los dados ruedan' : `Dados: ${a} y ${b}`}>
      <Dado n={ruedan ? 1 + (cara % 6) : a} />
      <Dado n={ruedan ? 1 + ((cara + 3) % 6) : b} />
    </div>
  );
}

interface PropsTurno {
  vista: Vista; yo: Jugador;
  enviar(m: DelMovil): void;
  freno: Freno;
  Tira(p: { color?: string; children: ComponentChildren }): ComponentChildren;
}

/* Lo que no se puede destripar mientras la pantalla anima. */
const foto = (tab: Datos, yo: Jugador) => {
  const f = tab.fichas[yo.id];
  return {
    monedas: yo.puntos,
    copas: f?.copas ?? 0,
    lejos: f ? (tab.copa - f.casilla + PUEBLO.length) % PUEBLO.length || PUEBLO.length : 0,
    ultimo: tab.ultimo,
    marcados: f?.carton.marcados ?? [],
    bingo: tab.bingo?.tirada ?? -1,
  };
};

/** `tirada` y `mueve`: se queda montado entre las dos. */
export function Turno({ vista, yo, enviar, freno, Tira }: PropsTurno) {
  const tab = vista.tab!;
  const anima = vista.fase === 'mueve';
  const antes = useRef<ReturnType<typeof foto> | null>(null);
  if (!anima) antes.current = foto(tab, yo);
  /* Recargado en plena animación: no se sabe lo de antes y no se enseña. */
  const ve = anima ? antes.current : foto(tab, yo);

  const anda = anima ? tab.pasos.find((p) => p.t === 'anda') : undefined;
  const turno = anda?.t === 'anda' ? anda.id : tab.orden[tab.turnoDe];
  const mio = turno === vista.yo;
  const quien = vista.jugadores.find((j) => j.id === turno)?.nombre ?? '';

  /* Vibra y avisa una vez cada vez que toca. */
  const toca = !anima && mio;
  useEffect(() => {
    if (!toca) return;
    navigator.vibrate?.(200);
    tocarAviso();
  }, [toca, tab.tirada]);

  const [lanzada, setLanzada] = useState(-1);
  const lanzando = !anima && lanzada === tab.tirada;
  /* Si no llega respuesta, se puede volver a tocar. */
  useEffect(() => {
    if (!lanzando) return;
    const t = window.setTimeout(() => setLanzada(-1), 4000);
    return () => clearTimeout(t);
  }, [lanzando]);
  const [rodadas, setRodadas] = useState(-1);
  useEffect(() => {
    if (!anima) return;
    const t = window.setTimeout(() => setRodadas(tab.tirada), RODAR);
    return () => clearTimeout(t);
  }, [anima, tab.tirada]);
  const ruedan = anima ? rodadas !== tab.tirada : lanzando;
  const dados = anima ? tab.pasos.find((p) => p.t === 'dados') : undefined;

  const ficha = tab.fichas[vista.yo];
  const carton = ficha?.carton;
  const cantador = tab.bingo && tab.bingo.tirada === tab.tirada ? tab.bingo.id : null;
  /* Un bingo propio durante la animación sí se cobra a la vista. */
  const extra = anima && ve && cantador === vista.yo && ve.bingo !== tab.tirada ? 10 : 0;

  return (
    <div class="movil tablero">
      <Tira color={mio ? '#c4254c' : undefined}><h1>{mio ? '¡Te toca!' : `Ronda ${tab.ronda}`}</h1></Tira>
      <div class="cuerpo">
        <div class="datos">
          <div aria-label="Tus monedas"><Moneda /><b>{ve ? ve.monedas + extra : '…'}</b><span>monedas</span></div>
          <div aria-label="Tus copas"><Copa /><b>{ve ? `${ve.copas}/${tab.meta}` : '…'}</b><span>{tab.meta === 1 ? 'copa' : 'copas'}</span></div>
          <div aria-label="Casillas hasta la copa"><span>copa a</span><b>{ve ? ve.lejos : '…'}</b><span>{ve?.lejos === 1 ? 'casilla' : 'casillas'}</span></div>
        </div>
        {carton && (
          <div class="carton">
            <p class="canto">
              {cantador
                ? <strong>¡Bingo de {nombres(vista, [cantador])}!</strong>
                : ve && ve.ultimo.length ? <>Ha salido {ve.ultimo.map((n, i) => <b key={i}>{n}</b>)}</> : 'Tu cartón'}
            </p>
            <div class={`numeros n${carton.numeros.length}`}>
              {carton.numeros.map((n) => {
                /* Con ayudas se marcan solos: lo recién cantado espera a que acabe la animación. */
                const si = carton.marcados.indexOf(n) >= 0 && !(anima && yo.ayudas && tab.ultimo.indexOf(n) >= 0 && !(ve && ve.marcados.indexOf(n) >= 0));
                return (
                  <button type="button" key={n} class={si ? 'si' : ''} aria-pressed={si} onClick={() => { if (!si) enviar({ t: 'marcar', numero: n }); }}>{n}</button>
                );
              })}
            </div>
            <button type="button" class="bingo" disabled={carton.bloqueado} onClick={() => enviar({ t: 'bingo' })}>¡Bingo!</button>
          </div>
        )}
        <div class="jugada">
          {mio || anima ? (
            <>
              {!mio && <p class="quien">Tira {quien}</p>}
              <Dados a={dados?.t === 'dados' ? dados.a : 5} b={dados?.t === 'dados' ? dados.b : 3} ruedan={ruedan} />
              {dados?.t === 'dados' && !ruedan && <p class="suma">{dados.a + dados.b}</p>}
            </>
          ) : (
            <>
              {/* La vista no trae los personajes de los demás: su inicial. */}
              <span class="inicial" aria-hidden="true">{quien.charAt(0).toUpperCase()}</span>
              <p class="quien">Tira {quien}</p>
            </>
          )}
        </div>
      </div>
      {toca && (
        <div class="pie" {...freno}>
          <button type="button" class="verde tirar" disabled={lanzando} onClick={() => { setLanzada(tab.tirada); enviar({ t: 'tirar', tirada: tab.tirada }); }}>¡Tira!</button>
        </div>
      )}
    </div>
  );
}

/** Batalla sin mí: se vota mientras dura la prueba. */
export function Votar({ vista, enviar, Tira, children }: Pick<PropsTurno, 'vista' | 'enviar' | 'Tira'> & { children?: ComponentChildren }) {
  const tab = vista.tab!;
  const b = tab.batalla!;
  const voto = b.votos[vista.yo];
  return (
    <div class="movil tablero">
      <Tira color="#c4254c"><h1>¡Batalla!</h1></Tira>
      <div class="cuerpo centro">
        <h2>¿Quién gana?</h2>
        {([0, 1] as const).map((e) => (
          <button type="button" key={e} class={`equipo e${e}${voto === e ? ' si' : ''}`} aria-pressed={voto === e}
            onClick={() => enviar({ t: 'voto', equipo: e, tirada: tab.tirada })}>
            {nombres(vista, b.equipos[e])}
          </button>
        ))}
        <p class="nota">{voto === undefined ? 'Si aciertas, +2 monedas.' : 'Puedes cambiar el voto.'}</p>
      </div>
      {children}
    </div>
  );
}

/** Batalla sin mí, ya jugando: lo que he votado. */
export function Votado({ vista, personaje }: { vista: Vista; personaje: Personaje }) {
  const b = vista.tab!.batalla!;
  const voto = b.votos[vista.yo];
  return (
    <div class="movil tablero">
      <div class="cuerpo centro">
        <div class="pose"><img class="yo" src={imagenDe(personaje, 'quieto')} alt="" /></div>
        <h1 class="pildora">{voto === undefined ? '¡Batalla!' : `Has votado a ${nombres(vista, b.equipos[voto])}`}</h1>
        <p>{voto === undefined ? `${nombres(vista, b.equipos[0])} contra ${nombres(vista, b.equipos[1])}. ` : ''}Mira la pantalla.</p>
      </div>
    </div>
  );
}
