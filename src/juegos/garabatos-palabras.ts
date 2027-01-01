/* Las palabras de «Mini garabatos», por grupos, y los dibujos de la práctica. */
import type { Trazo } from './papel-trazos.ts';

const lista = (s: string) => s.split('|');

export const GRUPOS: string[][] = [
  /* animales */
  lista('Un gato|Un perro|Un pez|Una mariposa|Una araña|Un caracol|Un pulpo|Una tortuga|Una serpiente|Un pato|Un conejo|Un elefante|Una jirafa|Un león|Un cerdo|Un pingüino|Una ballena|Una vaca|Una oveja|Un mono|Un ratón|Una rana|Una abeja|Una mariquita|Un cangrejo|Un búho|Un camello|Un cocodrilo|Un erizo|Un murciélago'),
  /* comida */
  lista('Una manzana|Un plátano|Una pizza|Un helado|Una tarta|Una zanahoria|Una fresa|Un huevo frito|Una hamburguesa|Unas uvas|Un queso|Una sandía|Una piruleta|Una seta|Unas cerezas|Una piña|Un pan|Una galleta|Un caramelo|Un perrito caliente|Una mazorca de maíz|Unas palomitas|Un dónut'),
  /* cosas que se mueven */
  lista('Un coche|Un barco|Un avión|Una bici|Un tren|Un cohete|Un helicóptero|Un globo|Un submarino|Un paracaídas|Un monopatín|Un tractor|Un ovni|Un camión|Un autobús|Una moto'),
  /* cosas de casa */
  lista('Un paraguas|Unas gafas|Un reloj|Una llave|Una cama|Una silla|Una tele|Un teléfono|Una escoba|Unas tijeras|Una bombilla|Una taza|Una casa|Una puerta|Una ventana|Una escalera|Una bañera|Un cepillo de dientes|Un peine|Una cuchara|Un tenedor|Una sartén|Una vela|Un martillo|Un regalo'),
  /* cuentos */
  lista('Un fantasma|Un castillo|Una corona|Un robot|Un dinosaurio|Un dragón|Una sirena|Un pirata|Un payaso|Una bruja|Un mago|Un unicornio|Un muñeco de nieve|Un marciano|Una espada|Un vampiro|Un astronauta|Un hada|Un ninja|Un cofre del tesoro'),
  /* cuerpo y ropa */
  lista('Un ojo|Una nariz|Una boca|Una oreja|Una mano|Un pie|Un diente|Un corazón|Un hueso|Un bigote|Un sombrero|Una bota|Una camiseta|Un pantalón|Un vestido|Un calcetín|Una bufanda|Una corbata|Un anillo|Una mochila'),
  /* naturaleza */
  lista('El sol|La luna|Una estrella|Una nube|Un rayo|Un arcoíris|Un árbol|Una flor|Una hoja|Un volcán|Una isla|Un cactus|Una hoguera|Una ola|Una gota|Un copo de nieve'),
  /* cole y juegos */
  lista('Un libro|Un lápiz|Una regla|Un pincel|Un mapa|Una bandera|Una pelota|Una cometa|Una peonza|Un dado|Un puzle|Un tambor|Una guitarra|Un piano|Una trompeta|Un tobogán|Un columpio|Un oso de peluche|Una portería|Una raqueta|Una diana|Un yoyó'),
];

/* Otras maneras de llamarlas: al escribirlas sale la palabra de la lista. */
export const ALIAS: Record<string, string> = {
  'Un gato': 'minino', 'Un perro': 'perrito|chucho', 'Un pez': 'pescado', 'Un cerdo': 'cochino|guarro|puerco',
  'Una serpiente': 'culebra|víbora', 'Un cocodrilo': 'caimán', 'Un búho': 'lechuza', 'Un mono': 'gorila|chimpancé',
  'Un camello': 'dromedario', 'Una tarta': 'pastel', 'Una piruleta': 'chupachups|chupa chups',
  'Una hamburguesa': 'burger', 'Un perrito caliente': 'salchicha|hot dog', 'Una mazorca de maíz': 'panocha',
  'Un dónut': 'rosquilla', 'Una seta': 'champiñón|hongo', 'Un pan': 'barra de pan', 'Unas uvas': 'racimo',
  'Un helado': 'polo|cucurucho', 'Un coche': 'automóvil|auto|carro', 'Una bici': 'bicicleta', 'Una moto': 'motocicleta',
  'Un autobús': 'bus|autocar', 'Un avión': 'aeroplano|avioneta', 'Un barco': 'velero|barca',
  'Un cohete': 'nave|nave espacial', 'Un ovni': 'nave|nave espacial|platillo volante',
  'Un monopatín': 'patinete|patín|skate', 'Un tren': 'locomotora', 'Unas gafas': 'gafas de sol|lentes|anteojos',
  'Un reloj': 'despertador', 'Una tele': 'televisión|televisor', 'Un teléfono': 'móvil|smartphone',
  'Una bombilla': 'luz', 'Una taza': 'tazón', 'Una cuchara': 'cucharilla', 'Una bañera': 'baño', 'Un regalo': 'paquete',
  'Un marciano': 'extraterrestre|alien|alienígena', 'Un mago': 'brujo', 'Un astronauta': 'cosmonauta',
  'Un cofre del tesoro': 'baúl', 'Un vampiro': 'drácula', 'Una espada': 'sable', 'Un ojo': 'ojos',
  'Una oreja': 'orejas', 'Una mano': 'manos', 'Un pie': 'pies', 'Un diente': 'dientes|muela', 'Una boca': 'labios',
  'Un bigote': 'mostacho', 'Un sombrero': 'gorro|gorra', 'Una bota': 'botas', 'Un calcetín': 'calcetines',
  'Un pantalón': 'pantalones|vaqueros', 'Una camiseta': 'camisa', 'Un anillo': 'sortija|alianza',
  'Una mochila': 'cartera', 'Un arcoíris': 'arco iris', 'Una ola': 'olas|mar', 'Un rayo': 'relámpago',
  'Una hoguera': 'fuego|fogata', 'Un volcán': 'montaña', 'Un cactus': 'cacto', 'Una flor': 'rosa|margarita',
  'Una gota': 'agua', 'Una pelota': 'balón', 'Una peonza': 'trompo', 'Un puzle': 'puzzle|rompecabezas',
  'Un piano': 'teclado', 'Un pincel': 'brocha', 'Un oso de peluche': 'osito', 'Una raqueta': 'pala', 'Un dado': 'dados',
  'Un yoyó': 'yo-yo', 'Una portería': 'gol',
};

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
