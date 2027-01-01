/* Cuentas de la cámara, sin tocar la página. */
export interface Medidas {
  /** Tamaño de la pantalla, en píxeles CSS. */
  ancho: number;
  alto: number;
  /** Ancho del mapa tal como está colocado en la página, en píxeles CSS. */
  mapa: number;
}
export interface Encuadre { x: number; y: number; escala: number }

export const PROPORCION = 16 / 9;
const ACERCAR = 2.1;

const limitar = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

/** El mapa entero, centrado. */
export function entero(m: Medidas): Encuadre {
  const ancho = Math.min(m.ancho, m.alto * PROPORCION);
  return { x: (m.ancho - ancho) / 2, y: (m.alto - ancho / PROPORCION) / 2, escala: ancho / m.mapa };
}

/** De cerca, con el punto (de 0 a 1 en cada eje) un poco por debajo del centro y sin enseñar el borde. */
export function cerca(m: Medidas, px: number, py: number): Encuadre {
  const ancho = Math.max(m.ancho, m.alto * PROPORCION) * ACERCAR;
  const alto = ancho / PROPORCION;
  return {
    x: limitar(m.ancho / 2 - px * ancho, m.ancho - ancho, 0),
    y: limitar(m.alto * 0.58 - py * alto, m.alto - alto, 0),
    escala: ancho / m.mapa,
  };
}

export const aTransform = (e: Encuadre) => `translate(${e.x.toFixed(1)}px,${e.y.toFixed(1)}px) scale(${e.escala.toFixed(4)})`;
