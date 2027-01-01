import { useEffect, useRef, useState } from 'preact/hooks';
import { Vista, ANCHO_MAPA, type Calidad } from '../tablero/Vista.ts';
import { cronometrar, resumir, veredicto, type Resultado } from './fluidez.ts';
import { imagen, VERSION } from '../version.ts';
import '../tablero/escena.css';

const PERSONAJES = ['reina', 'pirata', 'hortelana', 'mago', 'bruja', 'marinero'];
const SALIDAS = [7, 1, 26, 14, 21, 18];
const IMAGENES = PERSONAJES.map((p) => imagen(`p-${p}`));
/* Como en la partida: números del bingo en las casillas y la copa brillando. */
const NUMEROS = Array.from({ length: 30 }, (_, i) => (i ? 1 + (i % 10) : 0));
const CALIDADES: Calidad[] = ['alta', 'media', 'ligera'];
/* Quién mueve en cada calidad y cuánto: el mismo recorrido para poder comparar. */
const TURNOS: [number, number][] = [[0, 8], [3, 7], [2, 6]];

type Fase = { tipo: 'cargando' | 'jugando'; calidad: Calidad } | { tipo: 'fin' } | { tipo: 'error'; texto: string };
type Notas = Partial<Record<Calidad, Resultado>>;

function navegador(): string {
  const ua = navigator.userAgent;
  const motor = /(?:Chrome|CriOS)\/(\d+)/.exec(ua);
  const safari = /Version\/(\d+).*Safari/.exec(ua);
  const aparato = /Tizen/.test(ua) ? 'Samsung' : /AFT|Silk/.test(ua) ? 'Fire TV' : /CrKey/.test(ua) ? 'Chromecast'
    : /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android' : /Mac/.test(ua) ? 'Mac' : 'Otro';
  const version = motor ? `Chrome ${motor[1]}` : safari ? `Safari ${safari[1]}` : 'navegador desconocido';
  const densidad = Math.round((window.devicePixelRatio || 1) * 100) / 100;
  return `${aparato}, ${version}, ${window.innerWidth}×${window.innerHeight} a ${densidad}x`;
}

async function probar(raiz: HTMLElement, calidad: Calidad, sigue: () => boolean, alMontar: (v: Vista) => void): Promise<Resultado | null> {
  const vista = new Vista(raiz, calidad, PERSONAJES.map((id, i) => ({ id, img: IMAGENES[i]!, casilla: SALIDAS[i]! })));
  vista.numeros(NUMEROS);
  vista.copa(17);
  alMontar(vista);
  /* Un respiro para que el primer pintado no cuente. */
  await new Promise((r) => setTimeout(r, 700));
  const parar = cronometrar();
  for (const [quien, cuanto] of TURNOS) {
    if (!sigue()) break;
    await vista.acercar(PERSONAJES[quien]!);
    await vista.avanzar(PERSONAJES[quien]!, cuanto);
  }
  await vista.alejar();
  const tiempos = parar();
  return sigue() ? resumir(tiempos) : null;
}

export function Prueba() {
  const tablero = useRef<HTMLDivElement>(null);
  const boton = useRef<HTMLButtonElement>(null);
  const [vez, setVez] = useState(0);
  const [fase, setFase] = useState<Fase>({ tipo: 'cargando', calidad: 'alta' });
  const [notas, setNotas] = useState<Notas>({});

  useEffect(() => {
    let viva = true;
    let vista: Vista | null = null;
    const alCambiar = () => vista?.medir();
    window.addEventListener('resize', alCambiar);
    (async () => {
      setNotas({});
      for (const calidad of CALIDADES) {
        setFase({ tipo: 'cargando', calidad });
        await Vista.cargar(calidad, IMAGENES);
        if (!viva) return;
        setFase({ tipo: 'jugando', calidad });
        const nota = await probar(tablero.current!, calidad, () => viva, (v) => { vista = v; });
        if (!viva || !nota) return;
        setNotas((n) => ({ ...n, [calidad]: nota }));
      }
      setFase({ tipo: 'fin' });
    })().catch((e: Error) => viva && setFase({ tipo: 'error', texto: e.message }));
    return () => {
      viva = false;
      window.removeEventListener('resize', alCambiar);
    };
  }, [vez]);

  /* En la tele, el botón ya queda elegido para el mando. */
  useEffect(() => {
    if (fase.tipo === 'fin' || fase.tipo === 'error') boton.current?.focus();
  }, [fase]);

  const repetir = <button ref={boton} type="button" onClick={() => setVez(vez + 1)}>Repetir</button>;
  return (
    <>
      <div class="tablero" ref={tablero} />
      {(fase.tipo === 'cargando' || fase.tipo === 'jugando') && (
        <p class="cartel">{fase.tipo === 'cargando' ? 'Cargando' : 'Probando'} calidad {fase.calidad}, {CALIDADES.indexOf(fase.calidad) + 1} de 3</p>
      )}
      {fase.tipo === 'error' && <div class="fin"><h1>{fase.texto}</h1>{repetir}</div>}
      {fase.tipo === 'fin' && (
        <div class="fin">
          <h1>Haz una foto a esto</h1>
          <table>
            <thead><tr><th>Calidad</th><th>Resultado</th><th>Por segundo</th><th>Tirones</th><th>Peor</th></tr></thead>
            <tbody>
              {CALIDADES.map((c) => {
                const n = notas[c]!;
                return <tr key={c}><td>{c} ({ANCHO_MAPA[c]})</td><td>{veredicto(n)}</td><td>{n.media}</td><td>{n.tirones} %</td><td>{n.peor} ms</td></tr>;
              })}
            </tbody>
          </table>
          <p>{navegador()}. Versión {VERSION}</p>
          {repetir}
        </div>
      )}
    </>
  );
}
