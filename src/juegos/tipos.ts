import type { ComponentType } from 'preact';

/** Lo que necesita el móvil para jugar una vez. */
export interface PropsMovil<Reto, Jugada> {
  reto: Reto;
  ayuda: boolean;
  /** En la práctica no hay puntos y se puede repetir. */
  practica: boolean;
  /** Distinta cada vez que se juega; vacía en la práctica. Sirve para seguir donde estaba al recargar. */
  partida: string;
  /** Se llama una sola vez por partida jugada. null: no ha terminado a tiempo. */
  alTerminar(jugada: Jugada | null): void;
  /** Le ha tocado el otro papel. Siempre false si el juego no lo pide. */
  protagonista: boolean;
  /** Unas letras (máx. 14) bajo su personaje en la pantalla. En la práctica no hace nada. */
  alMarcar(texto: string): void;
  /** Algo pequeño que la pantalla ve mientras se juega. En la práctica no hace nada. */
  alVivo(d: unknown): void;
  /** Sube cada vez que se vuelve a conectar: quien manda en vivo reenvía todo. */
  conexion: number;
}
export interface PropsPantalla<Reto> {
  reto: Reto;
  /** Repite lo ya recibido en este turno y sigue. Devuelve cómo dejar de oír. */
  vivo(oye: (d: unknown) => void): () => void;
  protagonista?: { nombre: string };
}

export interface Puesto<Jugada> { id: string; jugada: Jugada | null }

/** Un minijuego. Las partes sin página (reto, nota, texto) son puras para poder probarlas. */
export interface Juego<Reto = unknown, Jugada = unknown> {
  /** El reto es igual para todos. `azar` devuelve de 0 a 1. `vez` empieza en 0 y sube cada vez que se repite el juego en la partida. */
  reto(azar: () => number, vez: number): Reto;
  /** Cuanto más baja, mejor. Notas iguales empatan. */
  nota(jugada: Jugada, reto: Reto): number;
  /** Lo que ha hecho, en pocas palabras: «9,82 segundos». */
  texto(jugada: Jugada, reto: Reto): string;
  /** Lo que se dice de quien acaba sin jugada, si no es «no ha terminado». */
  sinTerminar?: string;
  /** Comprueba lo que llega por la red antes de guardarlo. */
  valida(jugada: unknown): jugada is Jugada;
  frase(reto: Reto): string;
  /** Milisegundos desde «¡Ya!» hasta dar el juego por acabado. */
  limite(reto: Reto): number;
  Movil: ComponentType<PropsMovil<Reto, Jugada>>;
  /** Lo que se ve en la pantalla grande mientras se juega. */
  Pantalla: ComponentType<PropsPantalla<Reto>>;
  /** La demostración animada de los controles. */
  Demo: ComponentType<PropsPantalla<Reto>>;
  /** A uno le toca otro papel: no manda jugada, recibe la mejor de los demás. */
  conProtagonista?: boolean;
  /** Comprueba lo que el protagonista manda en vivo. */
  validaVivo?(d: unknown): boolean;
  /** Lo que se dice del protagonista, según si alguien ha puntuado. */
  textoProtagonista?(acierto: boolean): string;
  /** La pantalla la llama al llegar cada jugada válida, para adelantar y guardar cuentas caras. */
  prepara?(jugada: Jugada, reto: Reto): void;
  /** Lo que ha hecho cada uno, en su tarjeta del resultado. */
  Miniatura?: ComponentType<{ jugada: Jugada; reto: Reto }>;
}

/** Lo que se sabe de un juego sin descargarlo. */
export interface FichaJuego { id: string; nombre: string; color: string; minimo?: number; cargar(): Promise<Juego<any, any>> }
