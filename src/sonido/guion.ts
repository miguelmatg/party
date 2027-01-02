/* Qué suena en cada momento. Puro (docs/sonido.md). */
import type { Efecto, Pieza } from './lista.ts';
import type { Fase, Jugador } from '../partida/tipos.ts';
import type { Nivel } from './ajustes.ts';

/*
 * En «En punto» la música ayudaría a contar, en «Eco» taparía los tambores,
 * en «La soga» marca el botón y en «Vaqueros» se espera la campana. */
const SIN_MUSICA = ['en-punto', 'eco', 'soga', 'vaqueros'];

/** La música de cada fase y si va más floja. */
export function musicaDe(fase: Fase, juego?: string): [Pieza | null, boolean] {
  switch (fase) {
    case 'sala': return ['sala', false];
    case 'tirada':
    case 'mueve': return ['tablero', false];
    case 'prueba': return ['juego', true];
    case 'cuenta': return [null, false];
    case 'juego': return [SIN_MUSICA.indexOf(juego ?? '') < 0 ? 'juego' : null, false];
    case 'resultado': return ['juego', true];
    case 'final': return ['final', false];
  }
}

/** El sonido de cada salto: sube casilla a casilla (baja hacia atrás) y pasar la Salida suena aparte. */
export function saltos(de: number, n: number, casillas: number): { efecto: Efecto; tono: number }[] {
  const salida: { efecto: Efecto; tono: number }[] = [];
  for (let k = 1; k <= Math.abs(n); k++) {
    const llega = (de + Math.sign(n) * k + casillas) % casillas;
    salida.push(n > 0 && llega === 0 ? { efecto: 'salida', tono: 1 } : { efecto: 'paso', tono: 1 + Math.sign(n) * (k - 1) * 0.05 });
  }
  return salida;
}

/** Las monedas suenan una por una, hasta cinco. */
export const veces = (n: number) => Math.min(5, Math.abs(n));

/** Si la pantalla lee las instrucciones: «Con ayudas», solo si juega alguien conectado con ellas. */
export const habla = (voz: Nivel, jugadores: readonly Pick<Jugador, 'conectado' | 'espera' | 'ayudas'>[]) =>
  voz === 2 || (voz === 1 && jugadores.some((j) => j.conectado && !j.espera && j.ayudas));
