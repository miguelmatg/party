/* Dentro de la sala: la conexión y lo que toca en cada fase. */
import { useEffect, useRef, useState } from 'preact/hooks';
import Sala, { PREFIJO, type Estado, type Invitado } from '../red/sala.js';
import { MAX_JUGADORES } from '../partida/reglas.ts';
import { LARGOS, type AlMovil, type DelMovil, type Vista } from '../partida/tipos.ts';
import type { Personaje } from '../personaje/tipos.ts';
import { imagenDe } from '../personaje/hechos.ts';
import { ficha, idAparato, useCuenta, useDescargas, useJuego } from '../comun.ts';

interface Props {
  codigo: string; nombre: string; personaje: Personaje;
  alSalir(): void;
  /** Quiere cambiar nombre o personaje, sin salir de la sala. */
  alCambiar(): void;
  /** Ya no se puede cambiar: la partida ha empezado o se ha perdido el sitio. */
  alNoCambiar(): void;
}
/* Tras cambiar de fase, los botones de abajo no hacen nada este rato. */
const SIN_QUERER = 800;
type Jugador = Vista['jugadores'][number];

export function Mando(props: Props) {
  /* Cambiarla abre una conexión nueva. */
  const [intento, setIntento] = useState(0);
  return <Conexion key={intento} {...props} alReintentar={() => setIntento(intento + 1)} />;
}

function Conexion({ codigo, nombre, personaje, alSalir, alCambiar, alNoCambiar, alReintentar }: Props & { alReintentar(): void }) {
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

  const enviar = (m: DelMovil) => red.current?.enviar(m);

  useEffect(() => {
    const r = Sala.invitado({
      destino: PREFIJO + codigo,
      id: idAparato(),
      alEstado: (e, m) => {
        setEstado(e);
        setMotivo(m);
        if (e === 'conectado') {
          setProblema(null);
          r.enviar({ t: 'entrar', ...quien.current });
          if (pendiente.current) r.enviar(pendiente.current);
        } else if (e !== 'conectando') setProblema(e);
      },
      alMensaje: (m: AlMovil) => {
        if (m?.t !== 'vista') return;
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

  if (estado === 'fuera') {
    return <Mensaje titulo="Has entrado desde otra pestaña" boton="Usar esta" alTocar={alReintentar} />;
  }
  if (estado === 'expulsado') {
    return <Mensaje titulo={motivo === 'todos' ? 'Se ha cerrado la sala' : 'Te han sacado de la sala'} boton="Volver" alTocar={alSalir} />;
  }

  const yo = vista?.jugadores.find((j) => j.id === vista.yo);
  const fallo = estado === 'conectado' ? null : problema;
  const ayuda = fallo ? Sala.ayuda(fallo) : null;
  const consejos = ayuda && <ol class="consejos">{ayuda.pasos.map((t) => <li key={t}>{t}</li>)}</ol>;

  if (!vista || !yo) {
    const llena = vista && vista.jugadores.length >= MAX_JUGADORES;
    return (
      <div class="movil">
        <div class="cuerpo centro">
          <h1>{llena ? 'No cabe nadie más' : fallo === 'sin-anfitrion' ? 'No hay ninguna partida con ese código' : ayuda ? ayuda.titulo : 'Conectando…'}</h1>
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
      <Fase vista={vista} yo={yo} personaje={personaje} enviar={enviar} alCambiar={alCambiar}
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

function Mensaje({ titulo, boton, alTocar }: { titulo: string; boton: string; alTocar(): void }) {
  return (
    <div class="movil">
      <div class="cuerpo centro">
        <h1>{titulo}</h1>
        <button type="button" onClick={alTocar}>{boton}</button>
      </div>
    </div>
  );
}

interface PropsFase {
  vista: Vista; yo: Jugador; personaje: Personaje;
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
  const titulo = ficha(vista.turno?.juego)?.nombre;
  const figura = (salto?: boolean) => <img class="yo" src={imagenDe(personaje, salto ? 'salto' : 'quieto')} alt="" />;

  switch (vista.fase) {
    case 'sala':
      return master ? <Master {...props} freno={freno} /> : (
        <div class="movil">
          <div class="cuerpo centro">
            <h1>Estás dentro, {yo.nombre}</h1>
            {figura()}
            <p>Espera a que {manda} empiece.</p>
            {yo.ayudas && <p class="nota">Juegas con ayudas.</p>}
          </div>
          <div class="pie" {...freno}><button type="button" class="segundo" onClick={props.alCambiar}>Cambiar</button></div>
        </div>
      );

    case 'prueba': {
      const listos = vista.jugadores.filter((j) => j.conectado && j.listo).length;
      const total = vista.jugadores.filter((j) => j.conectado).length;
      const ayuda = yo.ayudas && !yo.sinAyudaAhora;
      return (
        <div class="movil">
          <div class="cuerpo">
            <h1>{titulo ?? 'Siguiente juego'}</h1>
            <p class="rotulo">{yo.listo ? `Estás listo: ${listos} de ${total}` : 'Prueba sin puntos'}</p>
            {juego && vista.turno
              ? <juego.Movil key={`${vista.n}-${ayuda}-${yo.listo}`} reto={vista.turno.reto} ayuda={ayuda} practica partida="" alTerminar={() => {}} />
              : <p>Cargando</p>}
            {yo.ayudas && (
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
      return yo.espera ? <Espera /> : <Numero titulo={titulo} />;

    case 'juego':
      if (yo.espera) return <Espera />;
      return (
        <div class="movil">
          <div class="cuerpo centro">
            <h1>{titulo}</h1>
            {juego && vista.turno
              ? <EnJuego key={vista.n} {...props} juego={juego} />
              : <p>Cargando</p>}
          </div>
        </div>
      );

    case 'resultado': {
      const r = vista.resultados.find((x) => x.id === vista.yo);
      return (
        <div class="movil">
          <div class="cuerpo centro">
            {r ? (
              <>
                <h1 class="grande">{r.puntos ? `${r.puesto}.º` : 'Sin puntos'}</h1>
                {figura(r.puesto === 1 && r.puntos > 0)}
                <p class="marca">{r.texto}</p>
                <p class="puntos">+{r.puntos}</p>
                <p>Llevas {yo.puntos} puntos.</p>
              </>
            ) : <><h1>Juegas en el siguiente</h1>{figura()}</>}
            {!master && <p class="nota">Sigue {manda}.</p>}
          </div>
          {master && <div class="pie" {...freno}><button type="button" onClick={() => enviar({ t: 'seguir', ...toque })}>Seguir</button></div>}
        </div>
      );
    }

    case 'final': {
      const puesto = 1 + vista.jugadores.filter((j) => j.puntos > yo.puntos).length;
      return (
        <div class="movil">
          <div class="cuerpo centro">
            <h1 class="grande">{puesto === 1 ? '¡Has ganado!' : `Quedas ${puesto}.º`}</h1>
            <div class={puesto === 1 ? 'bote' : ''}>{figura(puesto === 1)}</div>
            <p class="puntos">{yo.puntos} puntos</p>
          </div>
          {master && <div class="pie" {...freno}><button type="button" onClick={() => enviar({ t: 'seguir', ...toque })}>Otra partida</button></div>}
        </div>
      );
    }
  }
}

/* Una sola jugada por turno: si se recarga después de jugar, no se repite. */
function EnJuego({ vista, yo, alJugar, juego }: PropsFase & { juego: NonNullable<ReturnType<typeof useJuego>> }) {
  const [yaEstaba] = useState(yo.jugado);
  if (yaEstaba) return <p class="marca">Ya has jugado. Espera a los demás.</p>;
  return (
    <>
      <juego.Movil reto={vista.turno!.reto} ayuda={yo.ayudas && !yo.sinAyudaAhora} practica={false} partida={vista.turno!.id ?? ''}
        alTerminar={(jugada) => alJugar({ t: 'jugada', n: vista.n, jugada })} />
      {yo.jugado && <p class="nota">Esperando a los demás.</p>}
    </>
  );
}

function Espera() {
  return <div class="movil"><div class="cuerpo centro"><h1>Juegas en el siguiente</h1><p>Mira la pantalla.</p></div></div>;
}

function Numero({ titulo }: { titulo?: string }) {
  const n = useCuenta(true);
  return <div class="movil morado"><div class="cuerpo centro"><h1>{titulo}</h1><b key={n} class="numero">{n}</b></div></div>;
}

function Master({ vista, yo, personaje, enviar, alCambiar, freno }: PropsFase & { freno: Freno }) {
  /* Para echar hay que tocar dos veces. */
  const [echando, setEchando] = useState('');
  return (
    <div class="movil">
      <div class="cuerpo">
        <div class="cabeza">
          <img src={imagenDe(personaje, 'quieto')} alt="" />
          <div><h1>Mandas tú, {yo.nombre}</h1><button type="button" class="enlace" onClick={alCambiar}>Cambiar</button></div>
        </div>
        <h2>Juegos</h2>
        <div class="largos">
          {LARGOS.map((l) => (
            <button key={l} type="button" class={vista.largo === l ? '' : 'segundo'} aria-pressed={vista.largo === l} onClick={() => enviar({ t: 'largo', largo: l })}>{l}</button>
          ))}
        </div>
        <h2>Quién juega ({vista.jugadores.length})</h2>
        <ul class="lista">
          {vista.jugadores.map((j) => (
            <li key={j.id} class={j.conectado ? '' : 'fuera'}>
              <b>{j.nombre}</b>
              <button type="button" class={`chip${j.ayudas ? ' si' : ''}`} aria-pressed={j.ayudas} onClick={() => enviar({ t: 'ayudas', id: j.id, si: !j.ayudas })}>
                {j.ayudas ? 'Con ayudas' : 'Sin ayudas'}
              </button>
              {j.id === vista.yo ? <span class="hueco" /> : (
                <button type="button" class={`chip echar${echando === j.id ? ' seguro' : ''}`}
                  onClick={() => { if (echando === j.id) { enviar({ t: 'echar', id: j.id }); setEchando(''); } else setEchando(j.id); }}>
                  {echando === j.id ? '¿Seguro?' : 'Echar'}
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
