/* Qué juegos hay. Cada uno se descarga cuando toca. */
import type { FichaJuego } from './tipos.ts';

export const JUEGOS: FichaJuego[] = [
  { id: 'en-punto', nombre: 'En punto', color: '#8b4fd0', cargar: () => import('./en-punto.tsx').then((m) => m.juego) },
  { id: 'mitad', nombre: 'Mitad y mitad', color: '#2f6fed', cargar: () => import('./mitad.tsx').then((m) => m.juego) },
  { id: 'rebano', nombre: 'El rebaño', color: '#4f9a3d', cargar: () => import('./rebano.tsx').then((m) => m.juego) },
  { id: 'mecha', nombre: 'La mecha', color: '#e2572b', cargar: () => import('./mecha.tsx').then((m) => m.juego) },
];
