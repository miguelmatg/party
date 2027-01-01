/* Dentro de la sala: la conexión y lo que toca en cada fase. */
import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import Sala, { PREFIJO, type Estado, type Invitado } from '../red/sala.js';
import { MAX_JUGADORES } from '../partida/reglas.ts';
import { LARGOS, type AlMovil, type DelMovil, type Vista } from '../partida/tipos.ts';
import type { Personaje } from '../personaje/tipos.ts';
import { imagenDe } from '../personaje/hechos.ts';
import { JUEGOS } from '../juegos/catalogo.ts';
import { Confeti } from '../feria.tsx';
import { ficha, guardar, idAparato, useCuenta, useDescargas, useJuego } from '../comun.ts';
import { Menu } from './Menu.tsx';

interface Props {
  codigo: string; nombre: string; personaje: Personaje;
  alSalir(): void;
  /** Quiere cambiar nombre o personaje, sin salir de la sala. */
  alCambiar(): void;
  /** Ya no se puede cambiar: la partida ha empezado o se ha perdido el sitio. */
  alNoCambiar(): void;
  /** El formulario de «Cambiar» está encima: sin menú. */
  cambiando: boolean;
}
/* Tras cambiar de fase, los botones de abajo no hacen nada este rato. */
const SIN_QUERER = 800;
/* Lo que se espera a que llegue el «salir» antes de cerrar la conexión. */
const DESPEDIDA = 400;
type Jugador = Vista['jugadores'][number];
const MORADO = '#8b4fd0';

/** La franja de arriba, del color de lo que toca. */
export function Tira({ color = MORADO, alta, children }: { color?: string; alta?: boolean; children: ComponentChildren }) {
  return <header class={`tira${alta ? ' alta' : ''}`} style={{ background: color }}>{children}</header>;
}

/** El personaje de pie sobre su sombra. */
export function Pose({ personaje }: { personaje: Personaje }) {
  return (
    <div class="pose">
      <img class="yo" src={imagenDe(personaje, 'quieto')} alt="" />
    </div>
  );
}

export function Mando(props: Props) {
  /* Cambiarla abre una conexión nueva. */
  const [intento, setIntento] = useState(0);
  return <Conexion key={intento} {...props} alReintentar={() => setIntento(intento + 1)} />;
}

function Conexion({ codigo, nombre, personaje, alSalir, alCambiar, alNoCambiar, cambiando, alReintentar }: Props & { alReintentar(): void }) {
  const [vista, setVista] = useState<Vista | null>(null);
  const [estado, setEstado] = useState<Estado>('conectando');
  const [motivo, setMotivo] = useState<string>();
  /* Lo último que ha pasado, para no quedarse en «Conectando» cuando ya se sabe qué falla. */
  const [problema, setProblema] = useState<Estado | null>(null);
  const red = useRef<Invitado | null>(null);
  /* Con qué nombre y personaje se entra, también al reconectar. */
  const quien = useRef({ nombre, personaje });
  quien.current = { nombre, personaje };
  useDescargas();
  /* La jugada se repite al volver la conexión, por si se perdió. */
  const pendiente = useRef<Extract<DelMovil, { t: 'jugada' }> | null>(null);
  /* Sube en cada conexión: quien manda en vivo lo reenvía todo. */
  const [conexion, setConexion] = useState(0);

  const enviar = (m: DelMovil) => red.current?.enviar(m);
  /* Saliendo desde el menú: ya no se hace caso a nada ni se vuelve a entrar. */
  const saliendo = useRef(false);

  useEffect(() => {
    const r = Sala.invitado({
      destino: PREFIJO + codigo,
      id: idAparato(),
      alEstado: (e, m) => {
        if (saliendo.current) return;
        setEstado(e);
        setMotivo(m);
        if (e === 'conectado') {
          setProblema(null);
          setConexion((n) => n + 1);
          r.enviar({ t: 'entrar', ...quien.current });
          if (pendiente.current) r.enviar(pendiente.current);
        } else if (e !== 'conectando') setProblema(e);
      },
      alMensaje: (m: AlMovil) => {
        if (m?.t !== 'vista' || saliendo.current) return;
        if (m.vista.fase !== 'juego') pendiente.current = null;
        setVista(m.vista);
      },
    });
    red.current = r;
    const irse = () => r.cerrar();
    window.addEventListener('pagehide', irse);
    return () => {
      window.removeEventListener('pagehide', irse);
      r.cerrar();
    };
  }, []);

  /* Al cambiar nombre o personaje se vuelve a pedir entrar, con la misma conexión. */
  const cambiado = useRef(false);
  useEffect(() => {
    if (cambiado.current) enviar({ t: 'entrar', nombre, personaje });
    cambiado.current = true;
  }, [nombre, personaje]);
  useEffect(() => {
    if ((vista && vista.fase !== 'sala') || estado === 'fuera' || estado === 'expulsado') alNoCambiar();
  }, [vista?.fase, estado]);

  /* Al inicio y sin `?sala`, para que recargar no lo vuelva a meter. Sin conexión, sale igual. */
  const salir = () => {
    const hay = !!red.current?.conectado();
    saliendo.current = true;
    if (hay) enviar({ t: 'salir' });
    window.setTimeout(() => {
      red.current?.cerrar();
      guardar('party-dentro', null, () => sessionStorage);
      location.replace(location.pathname);
    }, hay ? DESPEDIDA : 0);
  };
  const yo = vista?.jugadores.find((j) => j.id === vista.yo);
  const master = !!vista && !!yo && estado === 'conectado' && vista.master === vista.yo;

  return (
    <div class="dentro">
      {contenido()}
      {!cambiando && (
        <Menu enSala={!vista || !yo || vista.fase === 'sala'} master={master} alSalir={salir}
          alTerminar={() => vista && enviar({ t: 'terminar', fase: vista.fase, n: vista.n })}
          alCerrar={() => enviar({ t: 'cerrar' })} />
      )}
    </div>
  );

  function contenido() {
    if (estado === 'fuera') {
      return <Mensaje personaje={personaje} titulo="Has entrado desde otra pestaña" boton="Usar esta" alTocar={alReintentar} />;
    }
    if (estado === 'expulsado') {
      return <Mensaje personaje={personaje} titulo={motivo === 'todos' ? 'Se ha cerrado la sala' : 'Te han sacado de la sala'} boton="Volver" alTocar={alSalir} />;
    }

    const fallo = estado === 'conectado' ? null : problema;
    const ayuda = fallo ? Sala.ayuda(fallo) : null;
    const consejos = ayuda && <ol class="consejos">{ayuda.pasos.map((t) => <li key={t}>{t}</li>)}</ol>;

    if (!vista || !yo) {
      const llena = vista && vista.jugadores.length >= MAX_JUGADORES;
      return (
        <div class="movil">
          <div class="cuerpo centro">
            <Pose personaje={personaje} />
            <h1 class="pildora">{llena ? 'No cabe nadie más' : fallo === 'sin-anfitrion' ? 'No hay ninguna partida con ese código' : ayuda ? ayuda.titulo : 'Conectando…'}</h1>
            <p class="codigo">{codigo}</p>
            {fallo === 'sin-anfitrion' && <p>Mira el código en la pantalla. Sigo intentándolo.</p>}
            {consejos}
          </div>
          <div class="pie">
            {fallo === 'sin-anfitrion'
              ? <button type="button" onClick={() => { location.href = location.pathname; }}>Escribir otro código</button>
              : <button type="button" class="segundo" onClick={alSalir}>Volver</button>}
          </div>
        </div>
      );
    }

    return (
      <>
        <Fase vista={vista} yo={yo} personaje={personaje} conexion={conexion} enviar={enviar} alCambiar={alCambiar}
          alJugar={(m) => { pendiente.current = m; enviar(m); }} />
        {estado !== 'conectado' && (
          <div class={`sin-red${consejos ? ' entera' : ''}`} role="status">
            <b>{ayuda ? ayuda.titulo : 'Reconectando…'}</b>
            {consejos}
          </div>
        )}
      </>
    );
  }
}

function Mensaje({ personaje, titulo, boton, alTocar }: { personaje: Personaje; titulo: string; boton: string; alTocar(): void }) {
  return (
    <div class="movil">
      <div class="cuerpo centro">
        <Pose personaje={personaje} />
        <h1 class="pildora">{titulo}</h1>
        <button type="button" onClick={alTocar}>{boton}</button>
      </div>
    </div>
  );
}

interface PropsFase {
  vista: Vista; yo: Jugador; personaje: Personaje; conexion: number;
  enviar(m: DelMovil): void;
  alJugar(m: Extract<DelMovil, { t: 'jugada' }>): void;
  alCambiar(): void;
}

/* Lo que llevan los botones de abajo para no hacer caso a un toque recién cambiada la pantalla. */
type Freno = { onClickCapture(e: Event): void };

function useFreno(marca: string): Freno {
  const ultima = useRef({ marca: '', desde: 0 });
  if (ultima.current.marca !== marca) ultima.current = { marca, desde: performance.now() };
  return {
    onClickCapture: (e) => {
      if (performance.now() - ultima.current.desde >= SIN_QUERER) return;
      e.preventDefault();
      e.stopPropagation();
    },
  };
}

function Fase(props: PropsFase) {
  const { vista, yo, personaje, enviar } = props;
  const master = vista.master === vista.yo;
  const manda = vista.jugadores.find((j) => j.id === vista.master)?.nombre ?? 'el máster';
  const juego = useJuego(vista.turno?.juego);
  const freno = useFreno(`${vista.fase}/${vista.n}`);
  const toque = { fase: vista.fase, n: vista.n };
  const { nombre: titulo, color = MORADO } = ficha(vista.turno?.juego) ?? {};
  const figura = (salto?: boolean) => <img class="yo" src={imagenDe(personaje, salto ? 'salto' : 'quieto')} alt="" />;

  switch (vista.fase) {
    case 'sala':
      return master ? <Master {...props} freno={freno} /> : (
        <div class="movil">
          <Tira><h1>Estás dentro, {yo.nombre}</h1></Tira>
          <div class="cuerpo centro">
            <Pose personaje={personaje} />
            <p class="pildora">Espera a que {manda} empiece</p>
            {yo.ayudas && <p class="nota">Juegas con ayudas.</p>}
          </div>
          <div class="pie" {...freno}><button type="button" class="segundo" onClick={props.alCambiar}>Cambiar</button></div>
        </div>
      );

    case 'prueba': {
      const listos = vista.jugadores.filter((j) => j.conectado && j.listo).length;
      const total = vista.jugadores.filter((j) => j.conectado).length;
      const ayuda = yo.ayudas && !yo.sinAyudaAhora;
      const suyo = vista.turno?.protagonista === vista.yo;
      return (
        <div class="movil">
          <Tira color={color} alta>
            <h1>{titulo ?? 'Siguiente juego'}</h1>
            <p class="rotulo">{yo.listo ? `Estás listo: ${listos} de ${total}` : 'Prueba sin puntos'}</p>
          </Tira>
          <div class="cuerpo">
            <div class="zona">
              {juego && vista.turno
                ? <juego.Movil key={`${vista.n}-${ayuda}-${yo.listo}-${suyo}`} reto={vista.turno.reto} ayuda={ayuda} practica partida="" alTerminar={() => {}}
                    protagonista={suyo} alMarcar={() => {}} alVivo={() => {}} conexion={props.conexion} />
                : <p>Cargando</p>}
            </div>
            {/* A quien le toca el otro papel, las ayudas no le cambian nada. */}
            {yo.ayudas && !suyo && (
              <button type="button" class={`interruptor${ayuda ? ' si' : ''}`} role="switch" aria-checked={ayuda} onClick={() => enviar({ t: 'ayuda', si: !ayuda })}>
                <span>Ayudas</span><i />
              </button>
            )}
          </div>
          <div class="pie" {...freno}>
            <button type="button" class={yo.listo ? 'segundo' : 'verde'} disabled={!juego} onClick={() => enviar({ t: 'listo', si: !yo.listo })}>
              {yo.listo ? 'Todavía no' : 'Listo'}
            </button>
            {master && <button type="button" class="segundo" onClick={() => enviar({ t: 'empezar', ...toque })}>Empezar ya</button>}
          </div>
        </div>
      );
    }

    case 'cuenta':
      return yo.espera ? <Espera personaje={personaje} /> : <Numero titulo={titulo} />;

    case 'juego':
      if (yo.espera) return <Espera personaje={personaje} />;
      return (
        <div class="movil">
          <Tira color={color}><h1>{titulo}</h1></Tira>
          <div class="cuerpo">
            {juego && vista.turno
              ? <EnJuego key={vista.n} {...props} juego={juego} />
              : <div class="zona"><p>Cargando</p></div>}
          </div>
        </div>
      );

    case 'resultado': {
      const r = vista.resultados.find((x) => x.id === vista.yo);
      const gana = !!r && r.puesto === 1 && r.puntos > 0;
      return (
        <div class={`movil${r ? ' fondo' : ''}`} style={r ? { backgroundColor: color } : undefined}>
          {gana && <Confeti piezas={16} />}
          <div class="cuerpo centro">
            {r ? (
              <>
                {figura(gana)}
                <div class={`premio${gana ? ' gana' : ''}`}>
                  <h1 class={r.puntos ? 'puesto' : 'grande'}>{r.puntos ? `${r.puesto}.º` : 'Sin puntos'}</h1>
                  <p class="marca">{r.texto}</p>
                  <p class="puntos">+{r.puntos}</p>
                  <p>Llevas {yo.puntos} puntos.</p>
                </div>
              </>
            ) : <><Pose personaje={personaje} /><h1 class="pildora">Juegas en el siguiente</h1></>}
            {!master && <p class="nota">Sigue {manda}.</p>}
          </div>
          {master && <div class="pie" {...freno}><button type="button" onClick={() => enviar({ t: 'seguir', ...toque })}>Seguir</button></div>}
        </div>
      );
    }

    case 'final': {
      const puesto = 1 + vista.jugadores.filter((j) => j.puntos > yo.puntos).length;
      const gana = puesto === 1 && yo.puntos > 0;
      return (
        <div class="movil fondo" style={{ backgroundColor: MORADO }}>
          {gana && <Confeti piezas={32} />}
          <div class="cuerpo centro">
            <div class={puesto === 1 ? 'bote' : ''}>{figura(puesto === 1)}</div>
            <div class={`premio${gana ? ' gana' : ''}`}>
              <h1 class="grande">{puesto === 1 ? '¡Has ganado!' : `Quedas ${puesto}.º`}</h1>
              <p class="puntos">{yo.puntos} puntos</p>
            </div>
          </div>
          {master && <div class="pie" {...freno}><button type="button" onClick={() => enviar({ t: 'seguir', ...toque })}>Otra partida</button></div>}
        </div>
      );
    }
  }
}

/* Una sola jugada por turno: si se recarga después de jugar, no se repite. */
function EnJuego({ vista, yo, alJugar, enviar, conexion, juego }: PropsFase & { juego: NonNullable<ReturnType<typeof useJuego>> }) {
  const [yaEstaba] = useState(yo.jugado);
  if (yaEstaba) return <div class="zona"><p class="marca">Ya has jugado. Espera a los demás.</p></div>;
  return (
    <>
      <div class="zona">
        <juego.Movil reto={vista.turno!.reto} ayuda={yo.ayudas && !yo.sinAyudaAhora} practica={false} partida={vista.turno!.id ?? ''}
          alTerminar={(jugada) => alJugar({ t: 'jugada', n: vista.n, id: vista.turno!.id, jugada })}
          protagonista={vista.turno!.protagonista === vista.yo} conexion={conexion}
          alMarcar={(m) => enviar({ t: 'marca', id: vista.turno!.id ?? '', m })} alVivo={(d) => enviar({ t: 'vivo', id: vista.turno!.id ?? '', d })} />
      </div>
      {yo.jugado && <p class="nota">Esperando a los demás.</p>}
    </>
  );
}

function Espera({ personaje }: { personaje: Personaje }) {
  return (
    <div class="movil">
      <div class="cuerpo centro"><Pose personaje={personaje} /><h1 class="pildora">Juegas en el siguiente</h1><p>Mira la pantalla.</p></div>
    </div>
  );
}

function Numero({ titulo }: { titulo?: string }) {
  const n = useCuenta(true);
  return <div class="movil morado"><div class="cuerpo centro"><h1>{titulo}</h1><b key={n} class="numero">{n}</b></div></div>;
}

function Master({ vista, yo, personaje, enviar, alCambiar, freno }: PropsFase & { freno: Freno }) {
  /* Para echar hay que tocar dos veces. */
  const [echando, setEchando] = useState('');
  const quitados = vista.quitados ?? [];
  const encendidos = JUEGOS.filter((j) => quitados.indexOf(j.id) < 0).length;
  return (
    <div class="movil">
      <Tira>
        <div class="cabeza">
          <img src={imagenDe(personaje, 'quieto')} alt="" />
          <div><h1>Mandas tú, {yo.nombre}</h1><button type="button" class="enlace" onClick={alCambiar}>Cambiar</button></div>
        </div>
      </Tira>
      <div class="cuerpo">
        <h2>Juegos</h2>
        <div class="largos">
          {LARGOS.map((l) => (
            <button key={l} type="button" class={vista.largo === l ? '' : 'segundo'} aria-pressed={vista.largo === l} onClick={() => enviar({ t: 'largo', largo: l })}>{l}</button>
          ))}
        </div>
        <h3>Cuáles</h3>
        <div class="cuales">
          {JUEGOS.map((j) => {
            const si = quitados.indexOf(j.id) < 0;
            return (
              <button key={j.id} type="button" class={si ? 'si' : ''} style={{ backgroundColor: si ? j.color : '' }} aria-pressed={si}
                aria-disabled={si && encendidos === 1} onClick={() => enviar({ t: 'juego', id: j.id, si: !si })}>
                {j.nombre}
              </button>
            );
          })}
        </div>
        <h2>Quién juega ({vista.jugadores.length})</h2>
        <ul class="lista">
          {vista.jugadores.map((j) => (
            <li key={j.id} class={j.conectado ? '' : 'fuera'}>
              <b>{j.nombre}</b>
              <button type="button" class={`interruptor${j.ayudas ? ' si' : ''}`} role="switch" aria-checked={j.ayudas} onClick={() => enviar({ t: 'ayudas', id: j.id, si: !j.ayudas })}>
                <span>Ayudas</span><i />
              </button>
              {j.id === vista.yo ? <span class="hueco" /> : (
                <button type="button" class={`echar${echando === j.id ? ' seguro' : ''}`} aria-label={echando === j.id ? undefined : `Echar a ${j.nombre}`}
                  onClick={() => { if (echando === j.id) { enviar({ t: 'echar', id: j.id }); setEchando(''); } else setEchando(j.id); }}>
                  {echando === j.id ? '¿Seguro?' : <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13" stroke="currentColor" stroke-width="3" stroke-linecap="round" /></svg>}
                </button>
              )}
            </li>
          ))}
        </ul>
      </div>
      <div class="pie" {...freno}><button type="button" class="verde" onClick={() => enviar({ t: 'empezar', fase: vista.fase, n: vista.n })}>Empezar</button></div>
    </div>
  );
}
