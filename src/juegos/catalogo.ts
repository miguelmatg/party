/* Qué juegos hay. Cada uno se descarga cuando toca. */
import type { FichaJuego, Formato } from './tipos.ts';

export const JUEGOS: FichaJuego[] = [
  { id: 'en-punto', nombre: 'En punto', color: '#8b4fd0', cargar: () => import('./en-punto.tsx').then((m) => m.juego) },
  { id: 'mitad', nombre: 'Mitad y mitad', color: '#2f6fed', cargar: () => import('./mitad.tsx').then((m) => m.juego) },
  { id: 'rebano', nombre: 'El rebaño', color: '#4f9a3d', cargar: () => import('./rebano.tsx').then((m) => m.juego) },
  { id: 'mecha', nombre: 'La mecha', color: '#e2572b', cargar: () => import('./mecha.tsx').then((m) => m.juego) },
  { id: 'eco', nombre: 'Eco', color: '#0e7c7b', cargar: () => import('./eco.tsx').then((m) => m.juego) },
  { id: 'calcado', nombre: 'Calcado', color: '#c2307a', cargar: () => import('./calcado.tsx').then((m) => m.juego) },
  { id: 'garabatos', nombre: 'Mini garabatos', color: '#8a5a2b', minimo: 3, cargar: () => import('./garabatos.tsx').then((m) => m.juego) },
];

/* Solo salen en las batallas del Tablero (docs/batallas.md): ni en «Cuáles» ni en Party. */
export const DUELOS: (FichaJuego & { formatos: Formato[] })[] = [
  { id: 'penaltis', nombre: 'Penaltis', color: '#2e8b57', formatos: ['1v1', '1v2', '1v3'], cargar: () => import('./penaltis.tsx').then((m) => m.juego) },
  { id: 'escondite', nombre: 'Escondite', color: '#7a5bb5', formatos: ['1v1', '1v2', '1v3'], cargar: () => import('./escondite.tsx').then((m) => m.juego) },
  { id: 'soga', nombre: 'La soga', color: '#c9622b', formatos: ['1v1', '2v2'], cargar: () => import('./soga.tsx').then((m) => m.juego) },
];
