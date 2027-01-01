/* «Mitad y mitad»: las cosas que se cortan y la geometría para cortarlas. Sin página.
   Todo va en un cuadrado de 100×100. */

export type Punto = [number, number];
/** La recta que pasa por (ax, ay) y (bx, by). */
export type Linea = [number, number, number, number];

interface Forma {
  nombre: string;
  /** Contorno: solo M, L, C y Z, en coordenadas absolutas. */
  d: string;
  color: string;
  /** Lo que se ve en la cara del corte. */
  dentro: string;
  /** Dibujo por encima del color, recortado al contorno. */
  detalle: string;
}

const O = '#17324d';
const puntos = (l: number[][], r: number, color: string) => l.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}"/>`).join('');
const raya = (d: string, color: string, ancho: number) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${ancho}" stroke-linecap="round"/>`;
const mancha = (x: number, y: number, rx: number, ry: number, color: string) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${color}"/>`;

/* De cuatro en cuatro, de fácil a difícil. */
export const FORMAS: Forma[] = [
  {
    nombre: 'tortilla', color: '#f7c23c', dentro: '#ffe48a',
    d: 'M50 10 C73 9 91 27 90 50 C91 73 72 91 49 90 C27 91 9 72 10 50 C9 28 27 11 50 10 Z',
    detalle: raya('M50 14 C71 14 86 30 86 50 C86 71 70 86 50 86 C30 86 14 71 14 50 C14 30 30 14 50 14 Z', '#d9871f', 6)
      + mancha(38, 36, 13, 9, '#e89a24') + mancha(62, 60, 15, 11, '#e89a24') + mancha(64, 32, 6, 5, '#d9871f') + mancha(32, 64, 7, 6, '#d9871f')
      + mancha(50, 48, 5, 3, '#ffe48a') + mancha(44, 72, 5, 3, '#ffe48a'),
  },
  {
    nombre: 'queso', color: '#ffd84d', dentro: '#fff0a8',
    d: 'M8 66 L82 14 C94 30 96 60 88 82 C60 90 30 82 8 66 Z',
    detalle: raya('M82 14 C94 30 96 60 88 82', '#e0952a', 12) + puntos([[46, 60], [68, 44], [74, 70]], 6.5, '#e8a92c') + puntos([[30, 66], [60, 74], [76, 28], [56, 52]], 3.5, '#e8a92c'),
  },
  {
    nombre: 'sandía', color: '#f2495c', dentro: '#ff9aa2',
    d: 'M6 32 L94 32 C94 58 74 78 50 78 C26 78 6 58 6 32 Z',
    detalle: raya('M6 32 C6 58 26 78 50 78 C74 78 94 58 94 32', '#1f7a35', 16) + raya('M12 32 C12 55 29 70 50 70 C71 70 88 55 88 32', '#d8f3b8', 5)
      + [[28, 42], [42, 52], [58, 52], [72, 42], [50, 40]].map(([x, y]) => mancha(x!, y!, 2.2, 3.4, O)).join(''),
  },
  {
    nombre: 'pizza', color: '#ffce54', dentro: '#ffe7a3',
    d: 'M50 50 L84.6 30 C88 36 90 43 90 50 C90 72 72 90 50 90 C28 90 10 72 10 50 C10 28 28 10 50 10 C57 10 64 12 70 15.4 Z',
    detalle: raya('M84.6 30 C88 36 90 43 90 50 C90 72 72 90 50 90 C28 90 10 72 10 50 C10 28 28 10 50 10 C57 10 64 12 70 15.4', '#d98a32', 13)
      + [[35, 32], [28, 58], [46, 72], [70, 66], [54, 24]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="7" fill="#d93a32" stroke="#a8261f" stroke-width="1.6"/>`).join('')
      + puntos([[44, 45], [62, 78], [25, 44], [72, 52], [36, 70]], 2.4, '#3f8f3a'),
  },
  {
    nombre: 'zanahoria', color: '#ff8a2a', dentro: '#ffc06e',
    d: 'M40 30 C32 26 26 16 30 8 C36 8 42 12 45 18 C44 10 46 4 52 2 C58 6 59 12 56 18 C60 11 66 8 72 10 C73 18 68 26 60 30 C68 34 70 42 67 52 C63 68 56 86 50 98 C44 86 37 68 33 52 C30 42 32 34 40 30 Z',
    detalle: '<path d="M0 0 H100 V30 L60 30 C54 34 46 34 40 30 L0 30 Z" fill="#4fae3c"/>' + raya('M50 28 L48 8 M46 28 L34 13 M54 28 L68 15', '#2f7d2a', 2.4)
      + raya('M34 44 L46 47 M66 54 L53 57 M39 66 L48 68 M58 76 L51 78', '#d9620f', 2.6),
  },
  {
    nombre: 'pera', color: '#c3d93f', dentro: '#fbf6c8',
    d: 'M47 17 L48 5 L55 5 L54 17 C64 20 65 30 66 40 C68 49 82 53 82 70 C82 86 68 95 50 94 C32 95 18 86 18 70 C18 53 32 49 34 40 C35 28 37 19 47 17 Z',
    detalle: '<path d="M44 0 H60 V18 L44 18 Z" fill="#8a5a2b"/>' + mancha(66, 74, 15, 17, '#f0a83a') + puntos([[38, 62], [46, 80], [33, 74], [52, 58], [58, 86], [44, 34], [56, 44]], 1.3, '#8a8f22'),
  },
  {
    nombre: 'pez', color: '#35b6c9', dentro: '#ffd7cf',
    d: 'M6 50 C16 28 36 22 54 28 C64 32 70 40 74 44 L94 26 C91 40 91 60 94 74 L74 56 C70 60 64 68 54 72 C36 78 16 72 6 50 Z',
    detalle: '<path d="M73 20 L100 20 L100 80 L73 80 Z" fill="#f2704b"/>' + mancha(38, 66, 30, 12, '#a6e6e0') + raya('M32 28 C40 40 40 60 32 72', '#17788f', 2.6)
      + raya('M46 40 C50 44 50 48 46 52 M56 45 C60 49 60 53 56 57 M56 34 C60 38 60 40 57 43 M78 38 L90 32 M78 50 L91 50 M78 62 L90 68', '#17788f', 2)
      + `<circle cx="21" cy="44" r="6" fill="#fff" stroke="${O}" stroke-width="1.6"/><circle cx="20" cy="45" r="2.8" fill="${O}"/>` + raya('M8 54 C12 57 15 57 18 55', O, 2),
  },
  {
    nombre: 'seta', color: '#e8423a', dentro: '#fff1d6',
    d: 'M6 52 C8 26 28 10 50 10 C72 10 92 26 94 52 C94 60 80 60 66 60 C66 72 72 82 68 90 C60 94 40 94 32 90 C28 82 34 72 34 60 C20 60 6 60 6 52 Z',
    detalle: '<path d="M20 58 L80 58 L80 100 L20 100 Z" fill="#f7e6bd"/>' + raya('M40 63 C40 74 37 82 38 88', '#d9bd86', 3) + mancha(34, 30, 9, 7, '#fff') + mancha(64, 24, 7, 5.5, '#fff') + mancha(74, 44, 8, 7, '#fff') + mancha(50, 47, 6, 5, '#fff') + mancha(17, 47, 5, 5, '#fff'),
  },
  {
    nombre: 'luna', color: '#ffe066', dentro: '#fff6bf',
    d: 'M62 8 C34 8 12 27 12 50 C12 73 34 92 62 92 C72 92 82 89 90 83 C66 82 48 68 48 50 C48 32 66 18 90 17 C82 11 72 8 62 8 Z',
    detalle: puntos([[32, 34]], 6, '#f2bf2e') + puntos([[27, 60]], 4.5, '#f2bf2e') + puntos([[46, 78]], 5.5, '#f2bf2e') + puntos([[54, 18], [40, 50], [68, 86]], 2.5, '#f2bf2e'),
  },
  {
    nombre: 'nube', color: '#e8f4ff', dentro: '#ffffff',
    d: 'M22 76 C8 76 2 66 5 57 C7 48 16 45 22 47 C18 32 32 22 43 27 C46 13 70 11 74 30 C86 26 96 38 90 49 C99 54 99 72 84 75 C78 85 62 85 55 78 C46 86 30 85 22 76 Z',
    detalle: raya('M12 66 C20 76 34 74 38 70 M48 72 C56 80 76 76 78 68 M76 40 C82 42 84 48 82 52 M32 42 C32 34 40 31 45 34', '#a9cdee', 4),
  },
  {
    nombre: 'bota', color: '#b9672f', dentro: '#eab988',
    d: 'M24 8 L58 8 C57 24 55 40 57 52 C66 60 84 60 91 70 C94 76 94 82 92 88 L62 88 L60 82 L46 82 L44 90 L22 90 C20 74 27 60 26 48 C27 34 25 20 24 8 Z',
    detalle: '<path d="M0 0 H100 V19 H0 Z" fill="#7d3f1c"/><path d="M0 79 H100 V100 H0 Z" fill="#5a2d16"/>' + raya('M27 23 L56 23 M30 75 C50 72 72 74 92 76', '#ffd9a0', 1.6)
      + raya('M44 30 C36 36 36 46 42 50 C48 46 48 36 44 30 M36 56 C40 60 48 60 52 56', '#ffd9a0', 2.2) + '<rect x="38" y="10" width="10" height="7" rx="1.5" fill="#ffcf3f"/>',
  },
  {
    nombre: 'jamón', color: '#a63a34', dentro: '#f08a80',
    d: 'M8 62 C8 40 28 30 46 34 C58 36 66 32 74 22 C72 12 80 6 85 12 C94 10 97 20 90 24 C88 30 82 30 80 30 C74 40 70 48 70 58 C70 78 52 92 34 90 C18 88 8 76 8 62 Z',
    detalle: '<path d="M62 30 L74 14 L82 0 L100 0 L100 34 L82 32 L72 42 Z" fill="#fff3da"/>' + mancha(38, 62, 22, 20, '#d65a50') + raya('M24 60 C32 54 40 66 52 60 M28 72 C36 68 42 76 50 72', '#ffd5cc', 3) + raya('M13 72 C22 90 52 90 66 72', '#f2d6a0', 7),
  },
];

/** El contorno como polígono: cada curva, en 14 tramos. */
function trazar(d: string): Punto[] {
  const n = (d.match(/[MLCZ]|-?[\d.]+/g) ?? []) as string[];
  const p: Punto[] = [];
  let i = 0, orden = '';
  const par = (): Punto => [Number(n[i++]), Number(n[i++])];
  while (i < n.length) {
    if (/[MLCZ]/.test(n[i]!)) orden = n[i++]!;
    if (orden === 'Z') break;
    if (orden !== 'C') p.push(par());
    else {
      const a = p[p.length - 1]!, b = par(), c = par(), e = par();
      for (let k = 1; k <= 14; k++) {
        const t = k / 14, u = 1 - t;
        const en = (j: 0 | 1) => u * u * u * a[j] + 3 * u * u * t * b[j] + 3 * u * t * t * c[j] + t * t * t * e[j];
        p.push([en(0), en(1)]);
      }
    }
  }
  const [x, y] = p[0]!, [z, w] = p[p.length - 1]!;
  if (Math.abs(x - z) + Math.abs(y - w) < 0.01) p.pop();
  return p;
}

/** Una forma ya centrada y girada: el polígono y el `transform` que pone igual su dibujo. */
export function colocada(n: number, giro: number): { poli: Punto[]; transform: string } {
  const p = trazar(FORMAS[n]!.d);
  const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  const k = 41 / Math.max(...p.map(([x, y]) => Math.hypot(x - cx, y - cy)));
  const r = (giro * Math.PI) / 180, co = Math.cos(r) * k, si = Math.sin(r) * k;
  return {
    poli: p.map(([x, y]) => [50 + (x - cx) * co - (y - cy) * si, 50 + (x - cx) * si + (y - cy) * co]),
    transform: `translate(50 50) rotate(${giro}) scale(${k}) translate(${-cx} ${-cy})`,
  };
}

/** Área con signo. */
export function area(p: Punto[]): number {
  let s = 0;
  for (let i = 0; i < p.length; i++) {
    const a = p[i]!, b = p[(i + 1) % p.length]!;
    s += a[0] * b[1] - b[0] * a[1];
  }
  return s / 2;
}

/** Centro de gravedad. */
export function centro(p: Punto[]): Punto {
  let x = 0, y = 0;
  for (let i = 0; i < p.length; i++) {
    const a = p[i]!, b = p[(i + 1) % p.length]!, c = a[0] * b[1] - b[0] * a[1];
    x += (a[0] + b[0]) * c;
    y += (a[1] + b[1]) * c;
  }
  const s = 6 * area(p);
  return [x / s, y / s];
}

/* De qué lado de la recta cae (positivo o negativo) y a qué distancia. */
export function lado([ax, ay, bx, by]: Linea, [x, y]: Punto): number {
  return ((bx - ax) * (y - ay) - (by - ay) * (x - ax)) / Math.hypot(bx - ax, by - ay);
}

/* Dónde cruza la recta el tramo p-q, sabiendo a qué distancia está cada extremo. */
const cruce = (p: Punto, q: Punto, dp: number, dq: number): Punto => {
  const t = dp / (dp - dq);
  return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
};

/** La parte del polígono que queda a un lado (`signo` 1 o -1). Si queda en varios trozos, salen
    unidos por tramos sin grosor sobre la recta: el área sigue siendo exacta. */
export function recortar(p: Punto[], l: Linea, signo: 1 | -1): Punto[] {
  const sale: Punto[] = [];
  p.forEach((a, i) => {
    const b = p[(i + 1) % p.length]!, da = lado(l, a) * signo, db = lado(l, b) * signo;
    if (da >= 0) sale.push(a);
    if ((da >= 0) !== (db >= 0)) sale.push(cruce(a, b, da, db));
  });
  return sale;
}

/** Los tramos de la recta que van por dentro del polígono: la cara del corte. */
export function cuerdas(p: Punto[], l: Linea): [Punto, Punto][] {
  const en: Punto[] = [];
  p.forEach((a, i) => {
    const b = p[(i + 1) % p.length]!, da = lado(l, a), db = lado(l, b);
    if ((da >= 0) !== (db >= 0)) en.push(cruce(a, b, da, db));
  });
  const largo = (q: Punto) => q[0] * (l[2] - l[0]) + q[1] * (l[3] - l[1]);
  en.sort((a, b) => largo(a) - largo(b));
  const sale: [Punto, Punto][] = [];
  for (let i = 0; i + 1 < en.length; i += 2) sale.push([en[i]!, en[i + 1]!]);
  return sale;
}

function dentro(p: Punto[], [x, y]: Punto): boolean {
  let si = false;
  p.forEach(([ax, ay], i) => {
    const [bx, by] = p[(i + 1) % p.length]!;
    if ((ay > y) !== (by > y) && x < ax + ((y - ay) / (by - ay)) * (bx - ax)) si = !si;
  });
  return si;
}

/** Si el trazo de a a b pasa por la forma (no su prolongación). */
export function toca(p: Punto[], l: Linea): boolean {
  const a: Punto = [l[0], l[1]], b: Punto = [l[2], l[3]];
  if (dentro(p, a) || dentro(p, b)) return true;
  return p.some((c, i) => {
    const d = p[(i + 1) % p.length]!, cd: Linea = [c[0], c[1], d[0], d[1]];
    return (lado(l, c) >= 0) !== (lado(l, d) >= 0) && (lado(cd, a) >= 0) !== (lado(cd, b) >= 0);
  });
}
