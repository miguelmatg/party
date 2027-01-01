/* Lo del modo Tablero que viaja y se guarda (docs/tablero.md). */
export type Modo = 'party' | 'tablero';
export interface Carton { numeros: number[]; marcados: number[]; bloqueado: boolean }
export interface Ficha { casilla: number; copas: number; carton: Carton }
export type Sorpresa = 'robar' | 'lluvia' | 'copa' | 'cambio';
/** Lo que la pantalla anima, en orden. */
export type Paso =
  | { t: 'dados'; a: number; b: number }
  | { t: 'anda'; id: string; de: number; n: number }          // n casillas; negativo hacia atrás
  | { t: 'cae'; casilla: number }
  | { t: 'monedas'; id: string; n: number; total: number }    // n puede ser negativo
  | { t: 'copa'; id: string; casilla: number; total: number } // la compra
  | { t: 'mudanza'; a: number }                                // la copa nueva
  | { t: 'sorpresa'; cual: Sorpresa; otro?: string }
  | { t: 'cambio'; a: string; b: string }
  | { t: 'batalla' };
export interface Batalla { equipos: [string[], string[]]; votos: Record<string, 0 | 1>; gana?: 0 | 1 | null }
export interface Tablero {
  meta: number;              // copas para ganar
  ronda: number;             // desde 1
  orden: string[];           // de esta ronda
  turnoDe: number;           // posición en `orden`
  tirada: number;            // sube con cada tirada: los mensajes viejos no valen
  copa: number;              // casilla
  numeros: number[];         // por casilla; 0 en la Salida
  cantados: number[];
  ultimo: number[];          // los cantados en la última tirada
  fichas: Record<string, Ficha>;
  pasos: Paso[];             // de la tirada en curso o la última
  batalla: Batalla | null;
  bingo: { id: string; tirada: number } | null; // el último cantado, para anunciarlo
}
