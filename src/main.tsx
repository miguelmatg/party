import './global.ts';
import { render, type ComponentType } from 'preact';
import { ponerseAlDia } from './version.ts';
import { compatible } from './compatible.ts';
import './estilos.css';

/* Para el aviso de index.html: la entrada ha arrancado. */
(window as any).partyArrancado = true;
document.getElementById('viejo')?.remove();

/* Cada entrada es un trozo aparte: solo se descarga la que toca. */
function entrada(): Promise<ComponentType> {
  const q = new URLSearchParams(location.search);
  if (q.has('prueba')) return import('./prueba/Prueba.tsx').then((m) => m.Prueba);
  if (q.has('sala')) return import('./movil/Movil.tsx').then((m) => m.Movil);
  if (q.has('pantalla')) return import('./pantalla/Pantalla.tsx').then((m) => m.Pantalla);
  return import('./inicio/Inicio.tsx').then((m) => m.Inicio);
}

const raiz = document.getElementById('app')!;
const aviso = (titulo: string, texto: string) => render(<div class="fin"><h1>{titulo}</h1><p>{texto}</p></div>, raiz);

const viejo = () => aviso('Este navegador es demasiado antiguo', 'Actualízalo o abre la página en otro aparato.');

compatible().then((si) => {
  if (!si) return viejo();
  return entrada().then(
    (Entrada) => render(<Entrada />, raiz),
    (e) => (e instanceof SyntaxError ? viejo() : aviso('No se ha podido cargar', 'Comprueba la conexión y vuelve a abrir la página.')),
  );
});
ponerseAlDia();
