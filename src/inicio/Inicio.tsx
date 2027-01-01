/* La entrada: este aparato es la pantalla o el mando. */
import type { ComponentType } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { imagen, importar } from '../version.ts';
import { despertar } from '../sonido/contexto.ts';
import './inicio.css';

export function Inicio() {
  const [codigo, setCodigo] = useState('');
  const [Pantalla, setPantalla] = useState<ComponentType | null>(null);
  /* Sin cargar otra página: el toque que elige ya deja sonar. */
  const yendo = useRef(false);
  /* Atrás o adelante en el historial: se carga lo que diga la dirección. */
  useEffect(() => {
    const cargar = () => location.reload();
    window.addEventListener('popstate', cargar);
    return () => window.removeEventListener('popstate', cargar);
  }, []);
  const serPantalla = () => {
    despertar();
    if (yendo.current) return;
    yendo.current = true;
    importar(() => import('../pantalla/Pantalla.tsx')).then(
      (m) => {
        history.pushState(null, '', '?pantalla');
        setPantalla(() => m.Pantalla);
      },
      () => { location.search = '?pantalla'; },
    );
  };
  if (Pantalla) return <Pantalla />;
  const limpio = codigo.toUpperCase().replace(/[^A-Z0-9]/g, '');
  const entrar = (e: Event) => {
    e.preventDefault();
    if (limpio.length === 6) location.search = `?sala=${limpio}`;
  };
  return (
    <div class="inicio" style={{ backgroundImage: `url(${imagen('mapa-ligera')})` }}>
      <div class="inicio-medio">
        <h1>Party</h1>
        <div class="inicio-caja">
          <button type="button" class="inicio-pantalla" onClick={serPantalla}>
            <svg viewBox="0 0 32 32" aria-hidden="true"><path d="M3 6h26v17H3zM10 28h12M16 23v5" /></svg>
            Esta es la pantalla
          </button>
          <form onSubmit={entrar}>
            <label for="codigo">
              <svg viewBox="0 0 32 32" aria-hidden="true"><path d="M9 3h14v26H9zM14 25h4" /></svg>
              Entrar con el móvil
            </label>
            <div class="inicio-fila">
              <input id="codigo" value={codigo} maxLength={8} placeholder="Código" autocomplete="off" autocapitalize="characters" spellcheck={false}
                onInput={(e) => setCodigo((e.target as HTMLInputElement).value)} />
              <button type="submit" disabled={limpio.length !== 6}>Entrar</button>
            </div>
          </form>
        </div>
      </div>
      <a href="?prueba">Prueba de fluidez</a>
    </div>
  );
}
