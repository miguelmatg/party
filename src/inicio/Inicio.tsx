/* La entrada: este aparato es la pantalla o el mando. */
import { useState } from 'preact/hooks';
import { imagen } from '../version.ts';
import './inicio.css';

export function Inicio() {
  const [codigo, setCodigo] = useState('');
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
          <button type="button" class="inicio-pantalla" onClick={() => { location.search = '?pantalla'; }}>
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
