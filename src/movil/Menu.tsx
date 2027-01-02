/* El menú del móvil: un botón arriba a la derecha y una hoja desde abajo. No para el juego. */
import { useEffect, useState } from 'preact/hooks';
import type { Ajustes, Nivel } from '../sonido/ajustes.ts';

type Accion = 'salir' | 'terminar' | 'cerrar';

interface Props {
  /** Sin partida en marcha: en la sala o todavía fuera. */
  enSala: boolean;
  /** Manda y hay conexión para hacerlo. */
  master: boolean;
  alSalir(): void;
  alTerminar(): void;
  alCerrar(): void;
  /** El volumen de la pantalla, si se puede cambiar. */
  sonido?: Ajustes;
  alSonido(v: Ajustes): void;
}

const NIVELES = ['Apagado', 'Bajo', 'Normal'];
const CANALES: [keyof Ajustes, string, string[]][] = [
  ['musica', 'Música', NIVELES], ['efectos', 'Efectos', NIVELES], ['voz', 'Voz', ['No', 'Con ayudas', 'Siempre']],
];

const TEXTOS: Record<Accion, [opcion: string, pregunta: string, si: string]> = {
  salir: ['Salir de la sala', '¿Salir de la sala?', 'Sí, salir'],
  terminar: ['Terminar la partida', '¿Terminar la partida?', 'Sí, terminar'],
  cerrar: ['Cerrar la sala', '¿Cerrar la sala?', 'Sí, cerrar'],
};

export function Menu({ enSala, master, alSalir, alTerminar, alCerrar, sonido, alSonido }: Props) {
  const [abierto, setAbierto] = useState(false);
  const [elegida, setElegida] = useState<Accion | null>(null);
  const opciones: Accion[] = ['salir'];
  if (master && !enSala) opciones.push('terminar');
  if (master) opciones.push('cerrar');
  /* Si cambia la fase o el mando mientras se pregunta, lo que ya no se puede hacer se quita. */
  const pide = elegida && opciones.indexOf(elegida) >= 0 ? elegida : null;
  const cerrar = () => { setAbierto(false); setElegida(null); };

  useEffect(() => {
    if (!abierto) return;
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape' || e.key === 'Esc') cerrar(); };
    document.addEventListener('keydown', tecla);
    return () => document.removeEventListener('keydown', tecla);
  }, [abierto]);

  const detalle = {
    salir: enSala ? 'Para volver tendrás que entrar otra vez.' : 'Pierdes tus puntos. Los demás siguen jugando.',
    terminar: 'Todos vuelven a la sala. Se pierden los puntos de esta partida.',
    cerrar: 'Salen todos y se pierde la partida.',
  };
  const hacer = { salir: alSalir, terminar: alTerminar, cerrar: alCerrar };

  return (
    <>
      <button type="button" class="menu-boton" aria-label="Menú" aria-haspopup="dialog" onClick={() => setAbierto(true)}>
        <svg viewBox="0 0 22 18" aria-hidden="true"><path d="M2 2h18M2 9h18M2 16h18" stroke="currentColor" stroke-width="4" stroke-linecap="round" /></svg>
      </button>
      {abierto && (
        <div class="velo-menu" onClick={(e) => { if (e.target === e.currentTarget) cerrar(); }}>
          <div class="hoja" role="dialog" aria-modal="true" aria-label="Menú">
            {pide ? (
              <>
                <h2>{TEXTOS[pide][1]}</h2>
                <p>{detalle[pide]}</p>
                <button type="button" class="peligro" onClick={() => { cerrar(); hacer[pide](); }}>{TEXTOS[pide][2]}</button>
                <button type="button" class="segundo" onClick={() => setElegida(null)}>No</button>
              </>
            ) : (
              <>
                {master && sonido && (
                  <div class="sonido">
                    <h2>Sonido</h2>
                    {CANALES.map(([canal, nombre, niveles]) => (
                      <div class="niveles" role="group" aria-label={nombre} key={canal}>
                        <b>{nombre}</b>
                        {niveles.map((texto, n) => (
                          <button type="button" key={texto} class={sonido[canal] === n ? '' : 'segundo'} aria-pressed={sonido[canal] === n}
                            onClick={() => alSonido({ ...sonido, [canal]: n as Nivel })}>{texto}</button>
                        ))}
                      </div>
                    ))}
                  </div>
                )}
                {opciones.map((o) => <button type="button" class="segundo" key={o} onClick={() => setElegida(o)}>{TEXTOS[o][0]}</button>)}
                <button type="button" class="seguir" onClick={cerrar}>{enSala ? 'Volver' : 'Seguir jugando'}</button>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
