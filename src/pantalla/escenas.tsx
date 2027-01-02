/* Lo que se ve en la pantalla grande en cada fase. */
import { useEffect, useState } from 'preact/hooks';
import type { DelEquipo, Juego as UnJuego, PropsPantalla } from '../juegos/tipos.ts';
import type { Jugador, Partida, Resultado } from '../partida/tipos.ts';
import { clasificar, jugadasDuelo } from '../partida/reglas.ts';
import { Equipo } from '../tablero/Escena.tsx';
import { imagenDe } from '../personaje/hechos.ts';
import { imagen } from '../version.ts';
import { ficha, useCuenta } from '../comun.ts';
import { Confeti, Feria } from '../feria.tsx';
import { sonar } from '../sonido/sonido.ts';

/* El mejor puesto que queda con puntos: quien iba primero puede haber salido. */
const primero = (p: Partida) => Math.min(...p.resultados.filter((r) => r.puntos > 0).map((r) => r.puesto));
const color = (p: Partida) => ficha(p.juegos[p.n])?.color ?? '#8b4fd0';
/* El color de cada juego, más oscuro, para el suelo. */
const SUELOS: Record<string, string> = { 'en-punto': '#6a3aa8', mitad: '#2456b8', rebano: '#3d7a2f', mecha: '#b0401c', eco: '#0a5b5a', calcado: '#962360', garabatos: '#68421e', penaltis: '#226b42', escondite: '#5c438c', soga: '#9c4a1f', frena: '#a8341c', moscas: '#506b1a', laberinto: '#8f5912', intruso: '#503a99', menos: '#9c7000', vaqueros: '#7d3d20' };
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
          <p class="manda">{!master ? 'Quien entre primero manda.'
            : `${p.modo === 'tablero' ? `Tablero a ${p.copas} ${p.copas === 1 ? 'copa' : 'copas'}` : `${p.largo} juegos`}. ${master.nombre} empieza desde su móvil.`}</p>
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

/* En el tablero no hay número de juegos: es la ronda o una batalla. */
const titulo = (p: Partida) => (!p.tab ? `Juego ${p.n + 1} de ${p.juegos.length}` : p.tab.batalla ? '¡Batalla!' : `Ronda ${p.tab.ronda}`);

/** En batalla, quién contra quién y los votos, a los lados. */
function Lados({ p }: { p: Partida }) {
  if (!p.tab?.batalla) return null;
  return <div class="lados"><Equipo p={p} lado={0} votos /><Equipo p={p} lado={1} votos /></div>;
}

/* Quiénes forman cada equipo, para los juegos que los pintan. */
function equipos(p: Partida): [DelEquipo[], DelEquipo[]] | undefined {
  const b = p.tab?.batalla;
  if (!b) return;
  const de = (ids: string[]) => p.jugadores.filter((j) => ids.indexOf(j.id) >= 0)
    .sort((x, y) => ids.indexOf(x.id) - ids.indexOf(y.id))
    .map((j) => ({ id: j.id, nombre: j.nombre, imagen: imagenDe(j.personaje, 'quieto') }));
  return [de(b.equipos[0]), de(b.equipos[1])];
}

/* Quienes juegan; en batalla, en el orden de los equipos. */
function jugando(p: Partida) {
  const quienes = p.jugadores.filter((j) => !j.espera);
  const b = p.tab?.batalla;
  if (!b) return quienes;
  const orden = b.equipos[0].concat(b.equipos[1]);
  return quienes.sort((x, y) => orden.indexOf(x.id) - orden.indexOf(y.id));
}

export function PruebaDeJuego({ p, juego }: { p: Partida; juego: UnJuego<any, any> | null }) {
  const suyo = protagonista(p);
  return (
    <div class="escena prueba" style={fondo(p)}>
      <Feria />
      <Lados p={p} />
      <p class="ronda">{titulo(p)}</p>
      <h1>{ficha(p.juegos[p.n])?.nombre}</h1>
      {juego && p.turno ? (
        <>
          <p class="frase">{juego.frase(p.turno.reto)}{suyo && <b class="letrero">Dibuja {suyo.nombre}</b>}</p>
          <juego.Demo reto={p.turno.reto} vivo={callado} protagonista={suyo && { nombre: suyo.nombre }} equipos={equipos(p)} />
        </>
      ) : <p class="frase">Cargando</p>}
      <Gente quienes={jugando(p)} senalado={suyo?.id} estado={(j) => (j.listo ? ['Listo', true] : ['Probando', false])} />
    </div>
  );
}

export function Cuenta({ p }: { p: Partida }) {
  const n = useCuenta(true);
  useEffect(() => sonar(n === '¡Ya!' ? 'ya' : 'cuenta'), [n]);
  return (
    <div class={`escena cuenta c-${p.juegos[p.n]}`} style={fondo(p)}>
      <Feria />
      <Lados p={p} />
      <h1>{ficha(p.juegos[p.n])?.nombre}</h1>
      <div class="centro"><b key={n} class={`numero${n.length > 1 ? ' ya' : ''}`}>{n}</b></div>
      {/* La misma gente que en la prueba, sin letreros: nadie se mueve del sitio. */}
      <Gente quienes={jugando(p)} senalado={p.turno?.protagonista} estado={(j) => (j.listo ? ['Listo', true] : ['Probando', false])} />
    </div>
  );
}

export function Juego({ p, juego, vivo, marcas }: { p: Partida; juego: UnJuego<any, any> | null; vivo: Vivo; marcas: Record<string, string> }) {
  const suyo = protagonista(p);
  return (
    <div class="escena juego" style={fondo(p)}>
      <Feria />
      <Lados p={p} />
      {juego && p.turno && <juego.Pantalla reto={p.turno.reto} vivo={vivo} protagonista={suyo && { nombre: suyo.nombre }} equipos={equipos(p)} />}
      <Gente quienes={jugando(p)} senalado={suyo?.id}
        estado={(j) => (j.jugada !== undefined ? ['¡Hecho!', true] : [marcas[j.id] || (j === suyo ? 'Dibuja' : 'Jugando'), false])} />
    </div>
  );
}

/** El revelado de un duelo o de un juego con `conjunta`, antes de las tarjetas: así no se sabe quién gana hasta que acaba. */
export function Revelacion({ p, juego }: { p: Partida; juego: UnJuego<any, any> | null }) {
  const turno = p.turno!;
  const quien = (id: string) => {
    const j = p.jugadores.find((z) => z.id === id);
    return { nombre: j?.nombre ?? '?', imagen: imagenDe(j?.personaje ?? { tipo: 'hecho', nombre: 'Reina' }, 'quieto') };
  };
  /* Se fijan al montar: si alguien sale o le echan a medias, sigue con su nombre y su dibujo. */
  const [jugadas] = useState(() => (turno.conjuntas ?? jugadasDuelo(p)).map((x) => ({ ...x, ...quien(x.id) })));
  return (
    <div class="escena juego revelado" style={fondo(p)}>
      <Feria />
      {turno.conjuntas
        ? juego?.RevelaTodos && <juego.RevelaTodos reto={turno.reto} jugadas={jugadas as any} />
        : juego?.Revelado && <juego.Revelado reto={turno.reto} jugadas={jugadas as any} desenlace={turno.desenlace!} />}
    </div>
  );
}

const enEquipo = (p: Partida, id: string, lado: 0 | 1) => p.tab!.batalla!.equipos[lado].indexOf(id) >= 0;
/* En batalla gana el equipo; si no, el mejor puesto. */
function esGanador(p: Partida, r: Resultado) {
  const b = p.tab?.batalla;
  if (b) return (b.gana === 0 || b.gana === 1) && enEquipo(p, r.id, b.gana);
  return r.puesto === primero(p) && r.puntos > 0;
}
/* Lo que se suma o se pierde. */
const cambio = (n: number) => (n < 0 ? `−${-n}` : `+${n}`);
const claseCambio = (n: number) => (n > 0 ? '' : n < 0 ? 'resta' : 'cero');

/* Quién se lleva este juego, en grande. */
function Titular({ p }: { p: Partida }) {
  const nombre = (id: string) => p.jugadores.find((j) => j.id === id)?.nombre ?? '';
  const ganan = p.resultados.filter((r) => esGanador(p, r)).map((r) => nombre(r.id));
  const b = p.tab?.batalla;
  const texto = !ganan.length ? (b ? 'Nadie gana' : p.tab ? 'Nadie gana monedas' : 'Nadie puntúa') : ganan.length === 1 ? `¡Gana ${ganan[0]}!` : ganan.length === 2 ? `¡Ganan ${ganan[0]} y ${ganan[1]}!` : b ? '¡Gana el equipo!' : '¡Empate!';
  const aciertan = b && (b.gana === 0 || b.gana === 1) ? Object.keys(b.votos).filter((id) => b.votos[id] === b.gana).map(nombre) : [];
  const confeti = useTras(900);
  return (
    <>
      <p class="nombre-juego">{p.tab ? `${titulo(p)} · ` : ''}{ficha(p.juegos[p.n])?.nombre}</p>
      <h1 class={texto.length > 22 ? 'largo' : ''}>{texto}</h1>
      {aciertan.length > 0 && <p class="aciertos">Voto acertado +2: <b>{aciertan.join(', ')}</b></p>}
      {p.tab && !b && <p class="aciertos">En este orden se tira ahora</p>}
      {confeti && ganan.length > 0 && <Confeti />}
    </>
  );
}

export function Resultados({ p, juego }: { p: Partida; juego: UnJuego<any, any> | null }) {
  const [sumados, setSumados] = useState(false);
  useEffect(() => sonar('resultado'), []);
  useEffect(() => {
    const t = window.setTimeout(() => setSumados(true), 1800);
    return () => clearTimeout(t);
  }, []);
  /* Con más de seis no se leerían de pie: en una tabla. */
  if (p.resultados.length > 6) return <Tabla p={p} sumados={sumados} />;
  const Miniatura = p.turno ? juego?.Miniatura : undefined;
  return (
    <div class={`escena resultado${Miniatura ? ' con-minis' : ''}${p.tab ? ' con-monedas' : ''}`} style={fondo(p)}>
      <Feria />
      <Titular p={p} />
      <div class={`gente suelo marcas${grupo(p.resultados.length)}`}>
        {p.resultados.map((r, i) => {
          const j = p.jugadores.find((x) => x.id === r.id);
          if (!j) return null;
          const gana = esGanador(p, r);
          return (
            <div key={r.id} class={`persona puesto${gana ? ' gana' : ''}`} style={{ animationDelay: `${i * 0.12}s` }}>
              <div class="marcador">
                <i>{r.puntos ? `${r.puesto}.º` : '–'}</i>
                {Miniatura && j.jugada !== undefined && j.jugada !== null && <div class="mini"><Miniatura jugada={j.jugada} reto={p.turno!.reto} /></div>}
                <small>{r.texto}</small>
                <em class={claseCambio(r.puntos)} style={{ animationDelay: `${0.7 + i * 0.12}s` }}>{cambio(r.puntos)}</em>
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
    <div class={`escena resultado${p.tab ? ' con-monedas' : ''}`} style={fondo(p)}>
      <Feria />
      <Titular p={p} />
      <ol class="tabla" style={{ '--filas': Math.ceil(p.resultados.length / 2) }}>
        {p.resultados.map((r, i) => {
          const j = p.jugadores.find((x) => x.id === r.id);
          if (!j) return null;
          const gana = esGanador(p, r);
          return (
            <li key={r.id} class={gana ? 'gana' : ''} style={{ animationDelay: `${i * 0.08}s` }}>
              <i>{r.puntos ? `${r.puesto}.º` : '–'}</i>
              <span class="cara"><Figura j={j} salto={gana} /></span>
              <span class="quien"><b>{j.nombre}</b><small>{r.texto}</small></span>
              <em class={claseCambio(r.puntos)} style={{ animationDelay: `${0.7 + i * 0.08}s` }}>{cambio(r.puntos)}</em>
              <strong key={String(sumados)} class={sumados ? 'suma' : ''}>{sumados ? j.puntos : j.puntos - r.puntos}</strong>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

export function Final({ p }: { p: Partida }) {
  const clasificados = clasificar(p);
  const orden = clasificados.map((c) => p.jugadores.find((j) => j.id === c.id)!);
  const de = (j: Jugador) => clasificados.find((c) => c.id === j.id)!;
  const puesto = (j: Jugador) => de(j).puesto;
  /* En el tablero mandan las copas, y debajo las monedas. */
  const marca = (j: Jugador) => (p.tab ? <><span class="ico copa-i" />{de(j).copas} <span class="ico moneda" />{j.puntos}</> : j.puntos);
  /* En el podio, el primero en el centro. */
  const podio = [orden[1], orden[0], orden[2]];
  /* Cuando entra el título, después de los cajones. */
  const confeti = useTras(1700);
  useEffect(() => { if (confeti) sonar('victoria'); }, [confeti]);
  return (
    <div class={`escena final${orden.length > 3 ? ' con-resto' : ''}${p.tab ? ' con-copas' : ''}`} style={{ backgroundImage: `url(${imagen('mapa-media')})` }}>
      <h1>{orden.length > 1 && puesto(orden[1]!) === 1 ? '¡Empate!' : `¡Gana ${orden[0]?.nombre ?? ''}!`}</h1>
      {confeti && orden[0] && (orden[0].puntos > 0 || de(orden[0]).copas > 0) && <Confeti piezas={40} />}
      <div class="podio">
        {podio.map((j, i) => j && (
          <div key={j.id} class={`cajon c${puesto(j) > 3 ? 3 : puesto(j)}`} style={{ order: i }}>
            <div class={puesto(j) === 1 ? 'baila' : ''}><Plantado j={j} salto={puesto(j) === 1} /></div>
            <div class="peana"><i>{puesto(j)}.º</i><b>{j.nombre}</b><strong>{marca(j)}</strong></div>
          </div>
        ))}
      </div>
      {orden.length > 3 && (
        <ul class="resto">{orden.slice(3).map((j) => <li key={j.id}><i>{puesto(j)}.º</i> {j.nombre} <strong>{marca(j)}</strong></li>)}</ul>
      )}
    </div>
  );
}

/** «¡Bingo de Ana y Eva! +10», con todos los que lo han hecho a la vez. */
export function AnuncioBingo({ p }: { p: Partida }) {
  const quienes = p.jugadores.filter((j) => p.tab!.bingo!.ids.indexOf(j.id) >= 0);
  useEffect(() => { if (quienes.length) sonar('bingo'); }, []);
  if (!quienes.length) return null;
  const nombres = quienes.map((j) => j.nombre);
  const ultimo = nombres.pop()!;
  return (
    <div class="anuncio" role="status">
      <Confeti piezas={32} />
      <div class={`cartelon bingos${quienes.length > 2 ? ' varios' : ''}`}>
        <div class="figuras">{quienes.map((j) => <Figura key={j.id} j={j} salto />)}</div>
        <h2>¡Bingo de {nombres.length ? `${nombres.join(', ')} y ${ultimo}` : ultimo}!</h2>
        <b>+10 <span class="ico moneda" /></b>
      </div>
    </div>
  );
}
