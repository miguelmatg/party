/* Los trazos del papel de dibujo, sin página: el tipo, la comprobación de lo que llega y cómo se pintan. */

export interface Trazo {
  /** Color: su posición en la lista de colores. */
  c: number;
  /** Grosor, en unidades de papel. */
  g: number;
  /** x0, y0, x1, y1… enteros de 0 a 1000 en un papel cuadrado. */
  p: number[];
}

const entero = (x: unknown, de: number, a: number) => typeof x === 'number' && Number.isInteger(x) && x >= de && x <= a;

/** Como mucho `maxNumeros` coordenadas entre todos los trazos. */
export function validaTrazos(x: unknown, maxNumeros: number): x is Trazo[] {
  if (!Array.isArray(x) || x.length > maxNumeros / 2) return false;
  let total = 0;
  return x.every((t: unknown) => {
    if (typeof t !== 'object' || t === null) return false;
    const { c, g, p } = t as Trazo;
    if (!entero(c, 0, 31) || !entero(g, 1, 200) || !Array.isArray(p) || p.length < 2 || p.length % 2) return false;
    total += p.length;
    return total <= maxNumeros && p.every((n) => entero(n, 0, 1000));
  });
}

/**
 * Pinta, encima de lo que haya, los trazos desde el número `desde` en un papel de `lado` píxeles.
 * Curvas que pasan por los puntos medios: es lo mismo que va dibujando el papel bajo el dedo.
 */
export function pintar(ctx: CanvasRenderingContext2D, trazos: Trazo[], lado: number, colores: string[], desde = 0): void {
  const k = lado / 1000;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let n = desde; n < trazos.length; n++) {
    const { c, g, p } = trazos[n]!;
    ctx.strokeStyle = ctx.fillStyle = colores[c] ?? colores[0] ?? '#17324d';
    ctx.lineWidth = g * k;
    ctx.beginPath();
    if (p.length === 2) {
      ctx.arc(p[0]! * k, p[1]! * k, (g * k) / 2, 0, Math.PI * 2);
      ctx.fill();
      continue;
    }
    ctx.moveTo(p[0]! * k, p[1]! * k);
    for (let i = 2; i < p.length - 2; i += 2) {
      ctx.quadraticCurveTo(p[i]! * k, p[i + 1]! * k, ((p[i]! + p[i + 2]!) / 2) * k, ((p[i + 1]! + p[i + 3]!) / 2) * k);
    }
    ctx.lineTo(p[p.length - 2]! * k, p[p.length - 1]! * k);
    ctx.stroke();
  }
}
