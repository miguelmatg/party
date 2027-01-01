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
      <div class="inicio-caja">
        <h1>Party</h1>
        <button type="button" class="inicio-pantalla" onClick={() => { location.search = '?pantalla'; }}>Esta es la pantalla</button>
        <form onSubmit={entrar}>
          <label for="codigo">Entrar con el móvil</label>
          <div class="inicio-fila">
            <input id="codigo" value={codigo} maxLength={8} placeholder="Código" autocomplete="off" autocapitalize="characters" spellcheck={false}
              onInput={(e) => setCodigo((e.target as HTMLInputElement).value)} />
            <button type="submit" disabled={limpio.length !== 6}>Entrar</button>
          </div>
        </form>
        <a href="?prueba">Prueba de fluidez</a>
      </div>
    </div>
  );
}
