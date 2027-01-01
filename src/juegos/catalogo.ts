/* Qué juegos hay. Cada uno se descarga cuando toca. */
import type { FichaJuego } from './tipos.ts';

export const JUEGOS: FichaJuego[] = [
  { id: 'en-punto', nombre: 'En punto', color: '#8b4fd0', cargar: () => import('./en-punto.tsx').then((m) => m.juego) },
];
