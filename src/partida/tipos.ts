import type { Personaje } from '../personaje/tipos.ts';

export type Fase = 'sala' | 'prueba' | 'cuenta' | 'juego' | 'resultado' | 'final';
export const LARGOS = [3, 5, 10] as const;

export interface Jugador {
  id: string;
  nombre: string;
  personaje: Personaje;
  conectado: boolean;
  puntos: number;
  /** Ayudas puestas por el máster para toda la partida. */
  ayudas: boolean;
  /** Las ha quitado solo para el juego actual. */
  sinAyudaAhora: boolean;
  listo: boolean;
  /** Entró con el juego ya empezado: espera al siguiente. */
  espera: boolean;
  /** undefined: aún juega. null: no ha terminado a tiempo. */
  jugada?: unknown;
}

export interface Resultado { id: string; puesto: number; puntos: number; texto: string }

export interface Turno {
  juego: string;
  reto: unknown;
  vez: number;
  /** Único cada vez que se juega: con él el móvil reconoce su reloj al recargar. Lo pone la pantalla al pasar a `juego`. */
  id?: string;
  /** Solo en juegos con protagonista: a quién le ha tocado. */
  protagonista?: string;
}

/** Lo que guarda la pantalla. */
export interface Partida {
  fase: Fase;
  master: string | null;
  jugadores: Jugador[];
  largo: number;
  /** Ids de los juegos que el máster ha apagado. */
  quitados: string[];
  /** Juegos ya elegidos para la partida, en orden. */
  juegos: string[];
  /** Posición en `juegos`. */
  n: number;
  turno: Turno | null;
  resultados: Resultado[];
  /** Tras recargar la pantalla: quienes estaban conectados y aún no han vuelto. */
  esperando?: string[];
  /** Cuántas veces ha sido cada uno protagonista en esta partida. */
  protagonismos?: Record<string, number>;
}

/** Lo que recibe cada móvil: sin las imágenes, que pesan y solo usa la pantalla. */
export interface Vista extends Omit<Partida, 'jugadores' | 'juegos' | 'esperando' | 'protagonismos'> {
  total: number;
  jugadores: (Omit<Jugador, 'personaje' | 'jugada'> & { jugado: boolean })[];
  yo: string;
}

/** Del móvil a la pantalla. */
export type DelMovil =
  | { t: 'entrar'; nombre: string; personaje: Personaje }
  | { t: 'listo'; si: boolean }
  | { t: 'ayuda'; si: boolean }
  /** `id`: el del turno. `n` se repite de una partida a otra. */
  | { t: 'jugada'; n: number; id?: string; jugada: unknown }
  /* Mientras se juega, con el `id` del turno. No pasan por las reglas ni se guardan. */
  | { t: 'marca'; id: string; m: string }
  | { t: 'vivo'; id: string; d: unknown }
  /** Se va de la partida. */
  | { t: 'salir' }
  /* Solo del máster */
  | { t: 'largo'; largo: number }
  | { t: 'juego'; id: string; si: boolean }
  | { t: 'ayudas'; id: string; si: boolean }
  | { t: 'echar'; id: string }
  /* Llevan lo que se veía al tocar: un segundo toque sin querer no se salta la pantalla siguiente. */
  | { t: 'empezar'; fase: Fase; n: number }
  | { t: 'seguir'; fase: Fase; n: number }
  /** De cualquier fase a la sala, con los puntos a cero. */
  | { t: 'terminar'; fase: Fase; n: number }
  /** Cierra la sala para todos: lo hace la pantalla, no las reglas. */
  | { t: 'cerrar' };

/** De la pantalla al móvil. */
export type AlMovil = { t: 'vista'; vista: Vista };
