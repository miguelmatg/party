import test from 'node:test';
import assert from 'node:assert/strict';
import { pintar, validaTrazos } from '../src/juegos/papel-trazos.ts';

const t = { c: 0, g: 16, p: [0, 0, 500, 500, 1000, 0] };

test('comprueba lo que llega', () => {
  assert.ok(validaTrazos([], 10));
  assert.ok(validaTrazos([t], 6));
  assert.ok(!validaTrazos([t], 5));
  assert.ok(!validaTrazos([t, t], 11));
  for (const x of [null, 'a', {}, [null], [{ ...t, p: [1] }], [{ ...t, p: [1, 2, 3] }], [{ ...t, p: [] }],
    [{ ...t, p: [0, 1001] }], [{ ...t, p: [0, -1] }], [{ ...t, p: [0, 1.5] }], [{ ...t, p: [0, '1'] }],
    [{ ...t, c: -1 }], [{ ...t, g: 0 }], [{ ...t, g: NaN }]]) assert.ok(!validaTrazos(x, 100), JSON.stringify(x));
});

test('pinta escalado, desde donde se le dice, y un punto suelto como un redondel', () => {
  const hecho: string[] = [];
  const ctx = new Proxy({} as Record<string, unknown>, {
    get: (o, k: string) => o[k] ?? ((...a: number[]) => hecho.push(`${k} ${a.slice(0, 4).join(',')}`)),
  }) as unknown as CanvasRenderingContext2D;
  pintar(ctx, [t, { c: 1, g: 20, p: [100, 100] }], 500, ['red', 'blue']);
  assert.deepEqual(hecho.slice(1, 4), ['moveTo 0,0', 'quadraticCurveTo 250,250,375,125', 'lineTo 500,0']);
  assert.ok(hecho.some((h) => h.startsWith('arc 50,50,5')));
  assert.equal(ctx.fillStyle, 'blue');
  hecho.length = 0;
  pintar(ctx, [t], 500, ['red'], 1);
  assert.deepEqual(hecho, []);
});
