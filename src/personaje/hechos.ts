/* Los ocho personajes hechos y de dónde sale la imagen de cualquiera. No carga nada de 3D. */
import { imagen } from '../version.ts';
import type { Personaje } from './tipos.ts';

export const HECHOS = ['Reina', 'Pirata', 'Cocinera', 'Bruja', 'Marinero', 'Hortelana', 'Diablo', 'Mago'];

/** Dirección de la imagen de un personaje, quieto o saltando. */
export function imagenDe(personaje: Personaje, postura: 'quieto' | 'salto'): string {
  if (personaje.tipo === 'propio') return personaje[postura];
  return imagen(`${postura === 'quieto' ? 'p' : 's'}-${personaje.nombre.toLowerCase()}`);
}
