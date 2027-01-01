/* Las palabras de «Mini garabatos», por grupos, y los dibujos de la práctica. */
import type { Trazo } from './papel-trazos.ts';

const lista = (s: string) => s.split('|');

export const GRUPOS: string[][] = [
  /* animales */
  lista('Un gato|Un pez|Una mariposa|Una araña|Un caracol|Un pulpo|Una tortuga|Una serpiente|Un pato|Un conejo|Un elefante|Una jirafa|Un león|Un cerdo|Un pingüino|Una ballena'),
  /* comida */
  lista('Una manzana|Un plátano|Una pizza|Un helado|Una tarta|Una zanahoria|Una fresa|Un huevo frito|Una hamburguesa|Unas uvas|Un queso|Una sandía|Una piruleta|Una seta|Unas cerezas'),
  /* cosas que se mueven */
  lista('Un coche|Un barco|Un avión|Una bici|Un tren|Un cohete|Un helicóptero|Un globo|Un submarino|Un paracaídas|Un monopatín|Un tractor|Un ovni|Un patinete'),
  /* cosas de casa */
  lista('Un paraguas|Unas gafas|Un sombrero|Una bota|Un reloj|Una llave|Una cama|Una silla|Un libro|Un lápiz|Una tele|Un teléfono|Una escoba|Unas tijeras|Una bombilla|Una taza'),
  /* cuentos */
  lista('Un fantasma|Un castillo|Una corona|Un robot|Un dinosaurio|Un dragón|Una sirena|Un pirata|Un payaso|Una bruja|Un mago|Un unicornio|Un muñeco de nieve|Un marciano|Una espada'),
];

/* Un círculo u óvalo como lista de puntos. */
function ovalo(x: number, y: number, rx: number, ry = rx, de = 0, a = 360): number[] {
  const p: number[] = [];
  const pasos = Math.max(4, Math.ceil(Math.abs(a - de) / 20));
  for (let i = 0; i <= pasos; i++) {
    const t = ((de + ((a - de) * i) / pasos) * Math.PI) / 180;
    p.push(Math.round(x + rx * Math.cos(t)), Math.round(y + ry * Math.sin(t)));
  }
  return p;
}
const t = (c: number, p: number[]): Trazo => ({ c, g: 18, p });

/* Lo que se dibuja solo en la práctica: la palabra y sus trazos (colores de COLORES). */
export const MUESTRAS: { palabra: string; trazos: Trazo[] }[] = [
  { palabra: 'Un pez', trazos: [
    t(2, ovalo(440, 500, 260, 170)), t(2, [690, 500, 860, 370, 860, 630, 690, 500]),
    t(0, ovalo(320, 450, 25)), t(1, ovalo(250, 520, 70, 40, 10, 90)), t(2, ovalo(460, 500, 70, 110, -60, 60)),
  ] },
  { palabra: 'Una manzana', trazos: [
    t(1, [500, 340, 400, 270, 270, 330, 230, 480, 290, 690, 400, 800, 500, 750, 600, 800, 710, 690, 770, 480, 730, 330, 600, 270, 500, 340]),
    t(5, [500, 340, 500, 250, 540, 170]), t(3, [520, 240, 620, 170, 700, 210, 620, 270, 520, 240]),
  ] },
  { palabra: 'Unas gafas', trazos: [
    t(0, ovalo(300, 500, 150)), t(0, ovalo(700, 500, 150)), t(0, [450, 480, 500, 440, 550, 480]),
    t(0, [150, 490, 90, 380]), t(0, [850, 490, 910, 380]),
  ] },
  { palabra: 'Una seta', trazos: [
    t(1, [170, 520, 230, 340, 370, 220, 500, 190, 630, 220, 770, 340, 830, 520, 170, 520]),
    t(5, [390, 520, 370, 780, 430, 830, 570, 830, 630, 780, 610, 520]),
    t(4, ovalo(370, 390, 45)), t(4, ovalo(580, 320, 55)), t(4, ovalo(690, 450, 30)),
  ] },
];
