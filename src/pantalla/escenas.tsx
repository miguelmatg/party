/* Lo que se ve en la pantalla grande en cada fase. */
import { useEffect, useState } from 'preact/hooks';
import type { Juego as UnJuego } from '../juegos/tipos.ts';
import type { Jugador, Partida } from '../partida/tipos.ts';
import { imagenDe } from '../personaje/hechos.ts';
import { imagen } from '../version.ts';
import { ficha, useCuenta } from '../comun.ts';

const color = (p: Partida) => ficha(p.juegos[p.n])?.color ?? '#8b4fd0';
const cuantos = (n: number) => (n > 8 ? ' muchos' : n > 5 ? ' varios' : '');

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
function Gente({ quienes, estado }: { quienes: Jugador[]; estado(j: Jugador): [string, boolean] }) {
  return (
    <div class={`gente suelo${grupo(quienes.length)}`}>
      {quienes.map((j) => {
        const [texto, hecho] = estado(j);
        return (
          <div key={j.id} class={`persona${hecho ? ' hecho' : ''}${j.conectado ? '' : ' fuera'}`}>
            <Plantado j={j} salto={hecho} />
            <b>{j.nombre}</b>
            <span>{j.conectado ? texto : 'Se ha ido'}</span>
          </div>
        );
      })}
    </div>
  );
}

export function Sala({ p, codigo, qr }: { p: Partida; codigo: string; qr: string }) {
  const master = p.jugadores.find((j) => j.id === p.master);
  return (
    <div class={`escena sala${p.jugadores.length > 8 ? ' llena' : ''}`} style={{ backgroundImage: `url(${imagen('mapa-media')})` }}>
      <div class="tarjeta">
        <img class="qr" src={qr} alt="Código QR para entrar" />
        <div>
          <h1>Entra con el móvil</h1>
          <p>{`${location.host}${location.pathname}`.replace(/\/$/, '')}</p>
          <div class="codigo">{codigo}</div>
          <p class="manda">{master ? `${p.largo} juegos. ${master.nombre} empieza desde su móvil.` : 'Quien entre primero manda.'}</p>
        </div>
      </div>
      <div class={`gente${cuantos(p.jugadores.length)}`}>
        {p.jugadores.map((j) => (
          <div key={j.id} class={`persona entra${j.conectado ? '' : ' fuera'}`}>
            <Figura j={j} />
            <b>{j.nombre}</b>
          </div>
        ))}
      </div>
    </div>
  );
}

export function PruebaDeJuego({ p, juego }: { p: Partida; juego: UnJuego<any, any> | null }) {
  return (
    <div class="escena prueba" style={{ background: color(p) }}>
      <p class="ronda">Juego {p.n + 1} de {p.juegos.length}</p>
      <h1>{ficha(p.juegos[p.n])?.nombre}</h1>
      {juego && p.turno ? (
        <>
          <p class="frase">{juego.frase(p.turno.reto)}</p>
          <juego.Demo reto={p.turno.reto} />
        </>
      ) : <p class="frase">Cargando</p>}
      <Gente quienes={p.jugadores} estado={(j) => (j.listo ? ['Listo', true] : ['Probando', false])} />
    </div>
  );
}

export function Cuenta({ p }: { p: Partida }) {
  const n = useCuenta(true);
  return <div class="escena cuenta" style={{ background: color(p) }}><b key={n} class="numero">{n}</b></div>;
}

export function Juego({ p, juego }: { p: Partida; juego: UnJuego<any, any> | null }) {
  return (
    <div class="escena juego" style={{ background: color(p) }}>
      {juego && p.turno && <juego.Pantalla reto={p.turno.reto} />}
      <Gente quienes={p.jugadores.filter((j) => !j.espera)} estado={(j) => (j.jugada !== undefined ? ['¡Hecho!', true] : ['Jugando', false])} />
    </div>
  );
}

export function Resultados({ p }: { p: Partida }) {
  const [sumados, setSumados] = useState(false);
  useEffect(() => {
    const t = window.setTimeout(() => setSumados(true), 1800);
    return () => clearTimeout(t);
  }, []);
  /* Con más de seis no se leerían de pie: en una tabla. */
  if (p.resultados.length > 6) return <Tabla p={p} sumados={sumados} />;
  return (
    <div class="escena resultado" style={{ background: color(p) }}>
      <h1>{ficha(p.juegos[p.n])?.nombre}</h1>
      <div class={`gente suelo marcas${grupo(p.resultados.length)}`}>
        {p.resultados.map((r, i) => {
          const j = p.jugadores.find((x) => x.id === r.id);
          if (!j) return null;
          return (
            <div key={r.id} class="persona puesto" style={{ animationDelay: `${i * 0.12}s` }}>
              <div class="marcador">
                <i>{r.puntos ? `${r.puesto}.º` : '–'}</i>
                <small>{r.texto}</small>
                <em style={{ animationDelay: `${0.7 + i * 0.12}s` }}>+{r.puntos}</em>
                <strong key={String(sumados)} class={sumados ? 'suma' : ''}>{sumados ? j.puntos : j.puntos - r.puntos}</strong>
              </div>
              <Plantado j={j} salto={r.puesto === 1 && r.puntos > 0} />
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
    <div class="escena resultado" style={{ background: color(p) }}>
      <h1>{ficha(p.juegos[p.n])?.nombre}</h1>
      <ol class="tabla" style={{ '--filas': Math.ceil(p.resultados.length / 2) }}>
        {p.resultados.map((r, i) => {
          const j = p.jugadores.find((x) => x.id === r.id);
          if (!j) return null;
          const gana = r.puesto === 1 && r.puntos > 0;
          return (
            <li key={r.id} class={gana ? 'gana' : ''} style={{ animationDelay: `${i * 0.08}s` }}>
              <i>{r.puntos ? `${r.puesto}.º` : '–'}</i>
              <span class="cara"><Figura j={j} salto={gana} /></span>
              <span class="quien"><b>{j.nombre}</b><small>{r.texto}</small></span>
              <em style={{ animationDelay: `${0.7 + i * 0.08}s` }}>+{r.puntos}</em>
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
  return (
    <div class="escena final" style={{ backgroundImage: `url(${imagen('mapa-media')})` }}>
      <h1>{puesto(orden[1] ?? orden[0]!) === 1 && orden.length > 1 ? '¡Empate!' : `¡Gana ${orden[0]?.nombre ?? ''}!`}</h1>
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
