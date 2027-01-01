/* Lo que se ve en la pantalla grande en cada fase. */
import { useEffect, useState } from 'preact/hooks';
import type { Juego as UnJuego, PropsPantalla } from '../juegos/tipos.ts';
import type { Jugador, Partida } from '../partida/tipos.ts';
import { imagenDe } from '../personaje/hechos.ts';
import { imagen } from '../version.ts';
import { ficha, useCuenta } from '../comun.ts';
import { Confeti, Feria } from '../feria.tsx';

/* El mejor puesto que queda con puntos: quien iba primero puede haber salido. */
const primero = (p: Partida) => Math.min(...p.resultados.filter((r) => r.puntos > 0).map((r) => r.puesto));
const color = (p: Partida) => ficha(p.juegos[p.n])?.color ?? '#8b4fd0';
/* El color de cada juego, más oscuro, para el suelo. */
const SUELOS: Record<string, string> = { 'en-punto': '#6a3aa8', mitad: '#2456b8', rebano: '#3d7a2f', mecha: '#b0401c', eco: '#0a5b5a', calcado: '#962360', garabatos: '#68421e' };
/* A quién le ha tocado el otro papel en este turno. */
const protagonista = (p: Partida) => p.jugadores.find((j) => j.id === p.turno?.protagonista);
const fondo = (p: Partida) => ({ background: color(p), '--suelo': SUELOS[p.juegos[p.n]!] ?? '#6a3aa8' });

/** Pasa a true cuando ha pasado ese rato. */
function useTras(ms: number) {
  const [ya, setYa] = useState(false);
  useEffect(() => {
    const t = window.setTimeout(() => setYa(true), ms);
    return () => clearTimeout(t);
  }, []);
  return ya;
}

const Visto = () => <svg class="visto" viewBox="0 0 20 20" aria-hidden="true"><path d="M3 11l5 5 9-11" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" /></svg>;

function Figura({ j, salto }: { j: Jugador; salto?: boolean }) {
  return <img class="figura" src={imagenDe(j.personaje, salto ? 'salto' : 'quieto')} alt="" />;
}

/* Cuántos son, para el tamaño con el que se plantan en el suelo (ver pantalla.css). */
const grupo = (n: number) => (n > 8 ? ' g12' : n > 6 ? ' g8' : n > 4 ? ' g6' : n > 3 ? ' g4' : ' g3');

/** El personaje de pie, con su sombra. */
function Plantado({ j, salto }: { j: Jugador; salto?: boolean }) {
  return <div class="plantado"><Figura j={j} salto={salto} /></div>;
}

/** Los personajes en el suelo, con lo que está haciendo cada uno. */
function Gente({ quienes, estado, senalado }: { quienes: Jugador[]; estado(j: Jugador): [string, boolean]; senalado?: string }) {
  return (
    <div class={`gente suelo${grupo(quienes.length)}`}>
      {quienes.map((j) => {
        const [texto, hecho] = estado(j);
        return (
          <div key={j.id} class={`persona${hecho ? ' hecho' : ''}${j.conectado ? '' : ' fuera'}${j.id === senalado ? ' protagonista' : ''}`}>
            <Plantado j={j} salto={hecho} />
            <b>{j.nombre}</b>
            <span>{j.conectado ? <>{hecho && <Visto />}{texto}</> : 'Se ha ido'}</span>
          </div>
        );
      })}
    </div>
  );
}

export function Sala({ p, codigo, qr }: { p: Partida; codigo: string; qr: string }) {
  const master = p.jugadores.find((j) => j.id === p.master);
  const n = p.jugadores.length;
  return (
    <div class={`escena sala${n > 6 ? ' llena' : ''}`} style={{ backgroundImage: `url(${imagen('mapa-media')})` }}>
      <div class="tarjeta">
        <img class="qr" src={qr} alt="Código QR para entrar" />
        <div>
          <h1>Entra con el móvil</h1>
          <p>{`${location.host}${location.pathname}`.replace(/\/$/, '')}</p>
          <div class="codigo">{codigo}</div>
          <p class="manda">{master ? `${p.largo} juegos. ${master.nombre} empieza desde su móvil.` : 'Quien entre primero manda.'}</p>
        </div>
      </div>
      <div class={`gente${n ? grupo(n) : ' vacia'}`}>
        {n ? p.jugadores.map((j) => (
          <div key={j.id} class={`persona entra${j.conectado ? '' : ' fuera'}`}>
            <Plantado j={j} />
            <b>{j.nombre}</b>
          </div>
        )) : [0, 1, 2].map((i) => <div key={i} class="hueco" aria-hidden="true">?</div>)}
      </div>
    </div>
  );
}

type Vivo = PropsPantalla<unknown>['vivo'];
/* La demostración no tiene nada en vivo. */
const callado: Vivo = () => () => {};

export function PruebaDeJuego({ p, juego }: { p: Partida; juego: UnJuego<any, any> | null }) {
  const suyo = protagonista(p);
  return (
    <div class="escena prueba" style={fondo(p)}>
      <Feria />
      <p class="ronda">Juego {p.n + 1} de {p.juegos.length}</p>
      <h1>{ficha(p.juegos[p.n])?.nombre}</h1>
      {juego && p.turno ? (
        <>
          <p class="frase">{juego.frase(p.turno.reto)}{suyo && <b class="letrero">Dibuja {suyo.nombre}</b>}</p>
          <juego.Demo reto={p.turno.reto} vivo={callado} protagonista={suyo && { nombre: suyo.nombre }} />
        </>
      ) : <p class="frase">Cargando</p>}
      <Gente quienes={p.jugadores} senalado={suyo?.id} estado={(j) => (j.listo ? ['Listo', true] : ['Probando', false])} />
    </div>
  );
}

export function Cuenta({ p }: { p: Partida }) {
  const n = useCuenta(true);
  return (
    <div class={`escena cuenta c-${p.juegos[p.n]}`} style={fondo(p)}>
      <Feria />
      <h1>{ficha(p.juegos[p.n])?.nombre}</h1>
      <div class="centro"><b key={n} class={`numero${n.length > 1 ? ' ya' : ''}`}>{n}</b></div>
      {/* La misma gente que en la prueba, sin letreros: nadie se mueve del sitio. */}
      <Gente quienes={p.jugadores.filter((j) => !j.espera)} senalado={p.turno?.protagonista} estado={(j) => (j.listo ? ['Listo', true] : ['Probando', false])} />
    </div>
  );
}

export function Juego({ p, juego, vivo, marcas }: { p: Partida; juego: UnJuego<any, any> | null; vivo: Vivo; marcas: Record<string, string> }) {
  const suyo = protagonista(p);
  return (
    <div class="escena juego" style={fondo(p)}>
      <Feria />
      {juego && p.turno && <juego.Pantalla reto={p.turno.reto} vivo={vivo} protagonista={suyo && { nombre: suyo.nombre }} />}
      <Gente quienes={p.jugadores.filter((j) => !j.espera)} senalado={suyo?.id}
        estado={(j) => (j.jugada !== undefined ? ['¡Hecho!', true] : [marcas[j.id] || (j === suyo ? 'Dibuja' : 'Jugando'), false])} />
    </div>
  );
}

/* Quién se lleva este juego, en grande. */
function Titular({ p }: { p: Partida }) {
  const ganan = p.resultados.filter((r) => r.puesto === primero(p) && r.puntos > 0).map((r) => p.jugadores.find((j) => j.id === r.id)?.nombre ?? '');
  const texto = !ganan.length ? 'Nadie puntúa' : ganan.length === 1 ? `¡Gana ${ganan[0]}!` : ganan.length === 2 ? `¡Ganan ${ganan[0]} y ${ganan[1]}!` : '¡Empate!';
  const confeti = useTras(900);
  return (
    <>
      <p class="nombre-juego">{ficha(p.juegos[p.n])?.nombre}</p>
      <h1 class={texto.length > 22 ? 'largo' : ''}>{texto}</h1>
      {confeti && ganan.length > 0 && <Confeti />}
    </>
  );
}

export function Resultados({ p, juego }: { p: Partida; juego: UnJuego<any, any> | null }) {
  const [sumados, setSumados] = useState(false);
  useEffect(() => {
    const t = window.setTimeout(() => setSumados(true), 1800);
    return () => clearTimeout(t);
  }, []);
  /* Con más de seis no se leerían de pie: en una tabla. */
  if (p.resultados.length > 6) return <Tabla p={p} sumados={sumados} />;
  const Miniatura = p.turno ? juego?.Miniatura : undefined;
  return (
    <div class={`escena resultado${Miniatura ? ' con-minis' : ''}`} style={fondo(p)}>
      <Feria />
      <Titular p={p} />
      <div class={`gente suelo marcas${grupo(p.resultados.length)}`}>
        {p.resultados.map((r, i) => {
          const j = p.jugadores.find((x) => x.id === r.id);
          if (!j) return null;
          const gana = r.puesto === primero(p) && r.puntos > 0;
          return (
            <div key={r.id} class={`persona puesto${gana ? ' gana' : ''}`} style={{ animationDelay: `${i * 0.12}s` }}>
              <div class="marcador">
                <i>{r.puntos ? `${r.puesto}.º` : '–'}</i>
                {Miniatura && j.jugada !== undefined && j.jugada !== null && <div class="mini"><Miniatura jugada={j.jugada} reto={p.turno!.reto} /></div>}
                <small>{r.texto}</small>
                <em class={r.puntos ? '' : 'cero'} style={{ animationDelay: `${0.7 + i * 0.12}s` }}>+{r.puntos}</em>
                <strong key={String(sumados)} class={sumados ? 'suma' : ''}>{sumados ? j.puntos : j.puntos - r.puntos}</strong>
              </div>
              <Plantado j={j} salto={gana} />
              <b>{j.nombre}</b>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Tabla({ p, sumados }: { p: Partida; sumados: boolean }) {
  return (
    <div class="escena resultado" style={fondo(p)}>
      <Feria />
      <Titular p={p} />
      <ol class="tabla" style={{ '--filas': Math.ceil(p.resultados.length / 2) }}>
        {p.resultados.map((r, i) => {
          const j = p.jugadores.find((x) => x.id === r.id);
          if (!j) return null;
          const gana = r.puesto === primero(p) && r.puntos > 0;
          return (
            <li key={r.id} class={gana ? 'gana' : ''} style={{ animationDelay: `${i * 0.08}s` }}>
              <i>{r.puntos ? `${r.puesto}.º` : '–'}</i>
              <span class="cara"><Figura j={j} salto={gana} /></span>
              <span class="quien"><b>{j.nombre}</b><small>{r.texto}</small></span>
              <em class={r.puntos ? '' : 'cero'} style={{ animationDelay: `${0.7 + i * 0.08}s` }}>+{r.puntos}</em>
              <strong key={String(sumados)} class={sumados ? 'suma' : ''}>{sumados ? j.puntos : j.puntos - r.puntos}</strong>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

export function Final({ p }: { p: Partida }) {
  const orden = p.jugadores.slice().sort((a, b) => b.puntos - a.puntos);
  const puesto = (j: Jugador) => 1 + orden.filter((x) => x.puntos > j.puntos).length;
  /* En el podio, el primero en el centro. */
  const podio = [orden[1], orden[0], orden[2]];
  /* Cuando entra el título, después de los cajones. */
  const confeti = useTras(1700);
  return (
    <div class={`escena final${orden.length > 3 ? ' con-resto' : ''}`} style={{ backgroundImage: `url(${imagen('mapa-media')})` }}>
      <h1>{puesto(orden[1] ?? orden[0]!) === 1 && orden.length > 1 ? '¡Empate!' : `¡Gana ${orden[0]?.nombre ?? ''}!`}</h1>
      {confeti && orden[0] && orden[0].puntos > 0 && <Confeti piezas={40} />}
      <div class="podio">
        {podio.map((j, i) => j && (
          <div key={j.id} class={`cajon c${puesto(j) > 3 ? 3 : puesto(j)}`} style={{ order: i }}>
            <div class={puesto(j) === 1 ? 'baila' : ''}><Plantado j={j} salto={puesto(j) === 1} /></div>
            <div class="peana"><i>{puesto(j)}.º</i><b>{j.nombre}</b><strong>{j.puntos}</strong></div>
          </div>
        ))}
      </div>
      {orden.length > 3 && (
        <ul class="resto">{orden.slice(3).map((j) => <li key={j.id}><i>{puesto(j)}.º</i> {j.nombre} <strong>{j.puntos}</strong></li>)}</ul>
      )}
    </div>
  );
}
