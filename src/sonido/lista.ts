/* Generado por `npm run sonido` (arte/sonido). No editar. */
export type Efecto = 'entra' | 'listo' | 'cuenta' | 'ya' | 'dados' | 'paso' | 'gana' | 'pierde' | 'salida' | 'copa' | 'mudanza' | 'ruleta' | 'sorpresa' | 'cambio' | 'batalla' | 'turno' | 'numero' | 'bingo' | 'hecho' | 'explota' | 'mecha' | 'oveja' | 'resultado' | 'victoria' | 'toque';
export type Pieza = 'sala' | 'tablero' | 'juego' | 'final';

/** Rutas relativas a la raíz de la web. */
export const ARCHIVO_EFECTOS = 'son/efectos.mp3';
/** [inicio, duración] en segundos dentro del archivo de efectos. */
export const EFECTOS: Record<Efecto, [number, number]> = {
  entra: [0.1, 0.407677],
  listo: [0.604656, 0.521771],
  cuenta: [1.223406, 0.416396],
  ya: [1.736781, 0.65174],
  dados: [2.4855, 0.894708],
  paso: [3.477188, 0.324427],
  gana: [3.898594, 0.577865],
  pierde: [4.573438, 0.856802],
  salida: [5.527219, 0.86149],
  copa: [6.485688, 1.18574],
  mudanza: [7.768406, 1.101115],
  ruleta: [8.9665, 1.482365],
  sorpresa: [10.545844, 0.785146],
  cambio: [11.427969, 0.663521],
  batalla: [12.188469, 0.939115],
  turno: [13.224563, 0.645396],
  numero: [13.966938, 0.545833],
  bingo: [14.60975, 1.335615],
  hecho: [16.042344, 0.60024],
  explota: [16.739563, 0.84374],
  mecha: [17.680281, 0.65274],
  oveja: [18.43, 0.821052],
  resultado: [19.348031, 0.965521],
  victoria: [20.410531, 1.676833],
  toque: [22.184344, 0.22599],
};
/** Se empieza en 0 y, al llegar a `fin`, se vuelve a `inicio` (loopStart y loopEnd). */
export const PIEZAS: Record<Pieza, { archivo: string; inicio: number; fin: number }> = {
  sala: { archivo: 'son/sala.mp3', inicio: 0.35, fin: 38.75 },
  tablero: { archivo: 'son/tablero.mp3', inicio: 0.35, fin: 94.263031 },
  juego: { archivo: 'son/juego.mp3', inicio: 0.35, fin: 27.778563 },
  final: { archivo: 'son/final.mp3', inicio: 9.640906, fin: 24.186375 },
};
