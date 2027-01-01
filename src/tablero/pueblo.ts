export type Tipo = 'salida' | 'monedas' | 'pierdes' | 'batalla' | 'avanza' | 'retrocede' | 'sorpresa' | 'vacia';
export interface Casilla {
  tipo: Tipo;
  /** Posición en el mapa, de 0 a 1. */
  x: number;
  y: number;
  /** Tamaño de lo que hay encima: más pequeño cuanto más lejos. */
  tam: number;
}

/* Las posiciones salen de arte/dibujar.cjs: si cambia el camino, hay que volver a copiarlas. */
export const PUEBLO: Casilla[] = [
  { tipo: 'salida', x: 0.2229, y: 0.6169, tam: 0.972 },
  { tipo: 'monedas', x: 0.2746, y: 0.6432, tam: 0.986 },
  { tipo: 'batalla', x: 0.3318, y: 0.655, tam: 0.995 },
  { tipo: 'pierdes', x: 0.3906, y: 0.6513, tam: 0.997 },
  { tipo: 'monedas', x: 0.4463, y: 0.6256, tam: 0.99 },
  { tipo: 'avanza', x: 0.5035, y: 0.6298, tam: 0.992 },
  { tipo: 'retrocede', x: 0.5586, y: 0.6562, tam: 1.001 },
  { tipo: 'batalla', x: 0.6174, y: 0.6662, tam: 1.002 },
  { tipo: 'monedas', x: 0.6767, y: 0.666, tam: 0.999 },
  { tipo: 'sorpresa', x: 0.7317, y: 0.6465, tam: 0.987 },
  { tipo: 'vacia', x: 0.7715, y: 0.6004, tam: 0.966 },
  { tipo: 'monedas', x: 0.7789, y: 0.5383, tam: 0.943 },
  { tipo: 'batalla', x: 0.7379, y: 0.4878, tam: 0.928 },
  { tipo: 'pierdes', x: 0.7375, y: 0.4307, tam: 0.906 },
  { tipo: 'monedas', x: 0.7513, y: 0.378, tam: 0.883 },
  { tipo: 'avanza', x: 0.705, y: 0.3465, tam: 0.874 },
  { tipo: 'retrocede', x: 0.6537, y: 0.3341, tam: 0.873 },
  { tipo: 'batalla', x: 0.6061, y: 0.3526, tam: 0.883 },
  { tipo: 'monedas', x: 0.5574, y: 0.3702, tam: 0.891 },
  { tipo: 'sorpresa', x: 0.5082, y: 0.3512, tam: 0.884 },
  { tipo: 'vacia', x: 0.4606, y: 0.3296, tam: 0.875 },
  { tipo: 'monedas', x: 0.4094, y: 0.3352, tam: 0.877 },
  { tipo: 'batalla', x: 0.3583, y: 0.3493, tam: 0.88 },
  { tipo: 'pierdes', x: 0.3077, y: 0.3432, tam: 0.874 },
  { tipo: 'monedas', x: 0.2583, y: 0.3389, tam: 0.869 },
  { tipo: 'avanza', x: 0.2274, y: 0.3886, tam: 0.886 },
  { tipo: 'retrocede', x: 0.2285, y: 0.4455, tam: 0.908 },
  { tipo: 'batalla', x: 0.2655, y: 0.4869, tam: 0.928 },
  { tipo: 'monedas', x: 0.24, y: 0.5317, tam: 0.942 },
  { tipo: 'sorpresa', x: 0.1904, y: 0.5675, tam: 0.95 },
];
