import { render } from 'preact';
import { Prueba } from './prueba/Prueba.tsx';
import { ponerseAlDia } from './version.ts';
import { compatible } from './compatible.ts';
import './estilos.css';

compatible().then((si) => {
  render(si ? <Prueba /> : (
    <div class="fin">
      <h1>Este navegador es demasiado antiguo</h1>
      <p>Actualízalo o abre la página en otro aparato.</p>
    </div>
  ), document.getElementById('app')!);
});
ponerseAlDia();
