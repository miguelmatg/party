import type { ComponentType } from 'preact';

export type Formato = '1v1' | '1v2' | '1v3' | '2v2';
/** El papel de cada uno en un duelo. equipo 0 es el de quien va solo, o el de quien cayó en la casilla. */
export interface Papel { equipo: 0 | 1; indice: number; tamanos: [number, number] }
export interface JugadaDuelo<J> {
  id: string; papel: Papel; jugada: J | null;
  /** Ha salido de la sala con el juego en marcha. */
  fuera?: boolean;
}
/** Quién gana y lo que se dice de cada uno. */
export interface Desenlace { gana: 0 | 1; textos: Record<string, string> }
/** Alguien de un equipo, para pintarlo. */
export interface DelEquipo { id: string; nombre: string; imagen: string }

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
  /** Solo en las batallas: de qué equipo es y cuántos hay en cada uno. */
  papel?: Papel;
}
export interface PropsPantalla<Reto> {
  reto: Reto;
  /** Repite lo ya recibido en este turno y sigue. Devuelve cómo dejar de oír. */
  vivo(oye: (d: unknown, id: string) => void): () => void;
  protagonista?: { nombre: string };
  /** Solo en las batallas. */
  equipos?: [DelEquipo[], DelEquipo[]];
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
  /** Ha jugado, pero no puntúa (pasarse): va detrás, con 0 y su `texto`. */
  nula?(jugada: Jugada, reto: Reto): boolean;
  /** Con la primera jugada buena se acaba el juego. */
  soloElPrimero?: boolean;
  /** Lo que se dice de quien acaba sin jugada, si no es «no ha terminado». */
  sinTerminar?: string;
  /** Comprueba lo que llega por la red antes de guardarlo. */
  valida(jugada: unknown): jugada is Jugada;
  frase(reto: Reto): string;
  /** La clave de su voz, si depende del reto (docs/voz.md). Sin ella, el id del juego. */
  voz?(reto: Reto): string;
  /** Milisegundos desde «¡Ya!» hasta dar el juego por acabado. */
  limite(reto: Reto): number;
  Movil: ComponentType<PropsMovil<Reto, Jugada>>;
  /** Lo que se ve en la pantalla grande mientras se juega. */
  Pantalla: ComponentType<PropsPantalla<Reto>>;
  /** La demostración animada de los controles. */
  Demo: ComponentType<PropsPantalla<Reto>>;
  /** A uno le toca otro papel: no manda jugada, recibe la mejor de los demás. */
  conProtagonista?: boolean;
  /** Comprueba lo que el protagonista (en un duelo, cualquier participante) manda en vivo. */
  validaVivo?(d: unknown): boolean;
  /** La jugada que sale de lo último enviado en vivo, para quien no llega a mandarla (solo duelos). */
  deVivo?(d: unknown): Jugada;
  /** Lo que se dice del protagonista, según si alguien ha puntuado. */
  textoProtagonista?(acierto: boolean, reto: Reto): string;
  /** La pantalla la llama al llegar cada jugada válida, para adelantar y guardar cuentas caras. */
  prepara?(jugada: Jugada, reto: Reto): void;
  /** Lo que ha hecho cada uno, en su tarjeta del resultado. */
  Miniatura?: ComponentType<{ jugada: Jugada; reto: Reto }>;
  /** Juegos de batalla: decide quién gana con todas las jugadas, sin `nota` ni puestos. Pura. */
  resolver?(jugadas: JugadaDuelo<Jugada>[], reto: Reto): Desenlace;
  /** La pantalla lo enseña al empezar `resultado`, antes de las tarjetas. */
  Revelado?: ComponentType<{ reto: Reto; jugadas: (JugadaDuelo<Jugada> & { nombre: string; imagen: string })[]; desenlace: Desenlace }>;
  /** Cuánto dura el revelado, en ms. */
  revelado?(jugadas: JugadaDuelo<Jugada>[], reto: Reto): number;
  /** Puntúa viendo a la vez todas las jugadas válidas, en vez de con `nota` y `texto`. nota null: no puntúa. Pura. */
  conjunta?(jugadas: { id: string; jugada: Jugada }[], reto: Reto): Record<string, { nota: number | null; texto: string }>;
  /** Con `conjunta`: la pantalla lo enseña al empezar `resultado`, antes de las tarjetas. */
  RevelaTodos?: ComponentType<{ reto: Reto; jugadas: { id: string; jugada: Jugada; nombre: string; imagen: string }[] }>;
  /** Cuánto dura `RevelaTodos`, en ms. */
  revelaTodosMs?: number;
}

/** Lo que se sabe de un juego sin descargarlo. */
export interface FichaJuego { id: string; nombre: string; color: string; minimo?: number; cargar(): Promise<Juego<any, any>> }
