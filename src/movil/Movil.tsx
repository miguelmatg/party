/* El móvil: manda lo que hace y pinta lo que le llega. */
import type { ComponentType } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import Sala from '../red/sala.js';
import { imagenDe } from '../personaje/hechos.ts';
import type { Personaje } from '../personaje/tipos.ts';
import { guardar, leer, useDespierto } from '../comun.ts';
import { importar } from '../version.ts';
import { despertar } from '../juegos/eco-sonido.ts';
import { Mando, Pose, Tira } from './Mando.tsx';
import './movil.css';

export interface Yo { nombre: string; personaje: Personaje | null }
type Creador = ComponentType<{ inicial?: Personaje; alTerminar(p: Personaje): void; alVolver?(): void }>;

const sesion = () => sessionStorage;

export function Movil() {
  const [codigo] = useState(() => Sala.limpiarCodigo(new URLSearchParams(location.search).get('sala')));
  const [yo, setYo] = useState<Yo>(() => leer<Yo>('party-yo') || { nombre: '', personaje: null });
  /* Al recargar en mitad de la partida se vuelve a entrar sin tocar nada. */
  const [dentro, setDentro] = useState(() => !!codigo && leer<string>('party-dentro', sesion) === codigo && !!yo.nombre && !!yo.personaje);
  const [Creador, setCreador] = useState<Creador | null>(null);
  const [fallo, setFallo] = useState('');
  /* Dentro de la sala, lo que se está cambiando: se manda al guardar, no a cada letra. */
  const [borrador, setBorrador] = useState<Yo | null>(null);
  useDespierto();

  /* Cualquier toque deja listo el aviso de «te toca». */
  useEffect(() => {
    const toques = ['touchend', 'pointerup', 'click'];
    toques.forEach((t) => document.addEventListener(t, despertar, true));
    return () => toques.forEach((t) => document.removeEventListener(t, despertar, true));
  }, []);

  const cambiar = (nuevo: Yo) => {
    setYo(nuevo);
    guardar('party-yo', nuevo);
  };
  const entrar = (si: boolean) => {
    setDentro(si);
    guardar('party-dentro', si ? codigo : null, sesion);
  };
  const crear = () => {
    setFallo('');
    importar(() => import('../personaje/Creador.tsx')).then(
      (m) => setCreador(() => m.Creador),
      () => setFallo('No se ha podido cargar. Comprueba la conexión y vuelve a probar.'),
    );
  };

  /* Al salir de la página se avisa a la pantalla; si el navegador la recupera, se carga de nuevo. */
  useEffect(() => {
    const volver = (e: PageTransitionEvent) => { if (e.persisted) location.reload(); };
    window.addEventListener('pageshow', volver);
    return () => window.removeEventListener('pageshow', volver);
  }, []);

  if (!codigo) {
    return (
      <div class="movil">
        <div class="cuerpo centro">
          <h1>Ese código no vale</h1>
          <button type="button" onClick={() => { location.href = location.pathname; }}>Escribir otro</button>
        </div>
      </div>
    );
  }
  const dejarDeCambiar = () => {
    setBorrador(null);
    setCreador(null);
  };
  const actual = borrador ?? yo;
  const editar = borrador ? setBorrador : cambiar;
  const nombre = actual.nombre.trim();
  const enSala = dentro && !!yo.nombre && !!yo.personaje;

  /* Nombre y personaje: antes de entrar, o por encima de la sala sin salir de ella. */
  const ficha = Creador ? (
    <Creador inicial={actual.personaje ?? undefined} alVolver={() => setCreador(null)}
      alTerminar={(personaje) => { editar({ ...actual, personaje }); setCreador(null); }} />
  ) : (
    <form class="movil" onSubmit={(e) => {
      e.preventDefault();
      if (!nombre) return;
      if (!actual.personaje) crear();
      else if (borrador) { cambiar(borrador); dejarDeCambiar(); }
      else entrar(true);
    }}>
      <Tira><h1>¿Cómo te llamas?</h1></Tira>
      <div class="cuerpo">
        <input class="nombre" value={actual.nombre} maxLength={14} placeholder="Tu nombre" autocomplete="off" aria-label="Tu nombre"
          onInput={(e) => editar({ ...actual, nombre: (e.target as HTMLInputElement).value })} />
        {actual.personaje ? (
          <>
            <Pose personaje={actual.personaje} />
            <button type="button" class="segundo" onClick={crear}>Cambiar personaje</button>
          </>
        ) : (
          <div class="muestra" aria-hidden="true">
            {['Pirata', 'Reina', 'Mago'].map((n) => <img key={n} src={imagenDe({ tipo: 'hecho', nombre: n }, 'quieto')} alt="" />)}
          </div>
        )}
        {fallo && <p class="aviso">{fallo}</p>}
      </div>
      <div class="pie">
        <button type="submit" class="verde" disabled={!nombre}>{borrador ? 'Guardar' : actual.personaje ? 'Entrar' : 'Elegir personaje'}</button>
      </div>
    </form>
  );

  if (!enSala) return ficha;
  return (
    <>
      <Mando codigo={codigo} nombre={yo.nombre} personaje={yo.personaje!} alSalir={() => entrar(false)}
        alCambiar={() => setBorrador(yo)} alNoCambiar={dejarDeCambiar} cambiando={!!borrador} />
      {borrador && <div class="encima">{ficha}</div>}
    </>
  );
}
