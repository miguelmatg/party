import test from 'node:test';
import assert from 'node:assert/strict';
import { intruso, tableros, girar, empezar, tocar, DIBUJOS, CAMBIOS, TOTAL, DURA, GAG, CASTIGO } from '../src/juegos/intruso-reglas.ts';

test('los tableros: 30, iguales para todos, sin repetir dibujo en tres y de tamaño creciente', () => {
  const vistos = new Set<string>();
  for (let semilla = 0; semilla < 200; semilla++) {
    const t = tableros({ semilla, vez: 0 }, false);
    assert.equal(t.length, TOTAL);
    assert.deepEqual(t, tableros({ semilla, vez: 0 }, false));
    assert.deepEqual(t.slice(0, 5).map((x) => x.lado), [3, 4, 4, 5, 5]);
    assert.deepEqual(tableros({ semilla, vez: 2 }, false).slice(0, 4).map((x) => x.lado), [4, 4, 5, 5]);
    t.forEach((x, i) => {
      assert.ok(x.sitio >= 0 && x.sitio < x.lado * x.lado);
      assert.ok(x.dibujo !== t[i - 1]?.dibujo && x.dibujo !== t[i - 2]?.dibujo);
      vistos.add(x.dibujo).add(x.cambio);
    });
    assert.ok(tableros({ semilla, vez: 0 }, true).every((x) => x.lado === 3 && x.sitio < 9));
  }
  assert.equal(vistos.size, DIBUJOS.length + CAMBIOS.length);
});

test('girar y reflejar: ocho órdenes distintos, sin perder casillas', () => {
  for (const lado of [3, 4, 5]) {
    const ordenes = new Set<string>();
    for (let g = 0; g < 8; g++) {
      const o = Array.from({ length: lado * lado }, (_, i) => girar(i, lado, g));
      assert.equal(new Set(o).size, lado * lado);
      assert.ok(o.every((x) => x >= 0 && x < lado * lado));
      ordenes.add(o.join());
    }
    assert.equal(ordenes.size, 8);
  }
});

test('tocar: acierto, celebración, castigo y final', () => {
  const e = empezar(1000, 0);
  const a = tocar(e, true, 2500);
  assert.deepEqual([a.n, a.ms, a.ini], [1, 1500, 2500 + GAG]);
  assert.equal(tocar(a, true, 2600), a);
  const f = tocar(a, false, 3000);
  assert.deepEqual([f.n, f.ms, f.castigo], [1, 1500, 3000 + CASTIGO]);
  assert.equal(tocar(f, true, 3000 + CASTIGO - 1), f);
  assert.equal(tocar(f, true, 3000 + CASTIGO).n, 2);
  assert.equal(tocar(a, true, 1000 + DURA), a);
  assert.equal(tocar(a, true, 1000 + DURA - 1).ms, DURA - 1);
  const lleno = { ...a, n: TOTAL };
  assert.equal(tocar(lleno, true, 9000), lleno);
});

test('nota, texto, validez y límite', () => {
  const r = intruso.reto(() => 0.5, 1);
  assert.deepEqual(r, { semilla: 5e8, vez: 1 });
  assert.ok(intruso.nota({ n: 9, ms: 25000 }, r) < intruso.nota({ n: 8, ms: 100 }, r));
  assert.ok(intruso.nota({ n: 9, ms: 20000 }, r) < intruso.nota({ n: 9, ms: 20100 }, r));
  assert.equal(intruso.texto({ n: 9, ms: 1 }, r), '9 intrusos');
  assert.equal(intruso.texto({ n: 1, ms: 1 }, r), '1 intruso');
  assert.equal(intruso.texto({ n: 0, ms: 0 }, r), 'Ni uno');
  assert.ok(intruso.nula!({ n: 0, ms: 0 }, r) && !intruso.nula!({ n: 1, ms: 1 }, r));
  assert.ok(intruso.valida({ n: 0, ms: 0 }) && intruso.valida({ n: 30, ms: DURA }));
  for (const x of [null, 3, {}, { n: 31, ms: 1 }, { n: -1, ms: 1 }, { n: 1.5, ms: 1 }, { n: 1, ms: 1.5 }, { n: 1, ms: DURA + 1 }, { n: 1, ms: -1 }, { n: '1', ms: 1 }]) assert.ok(!intruso.valida(x));
  assert.equal(intruso.limite(r), 28000);
});
