import test from 'node:test';
import assert from 'node:assert/strict';
import { MAXIMA, MINIMA, PAUSA, explota, ganado, mecha, momento, plantar, premio } from '../src/juegos/mecha-reglas.ts';

const M = [4000, 3000, 6000];

test('el reto: tres mechas de 3 a 14 s', () => {
  assert.deepEqual(mecha.reto(() => 0, 0).mechas, [MINIMA, MINIMA, MINIMA]);
  assert.deepEqual(mecha.reto(() => 1, 3).mechas, [MAXIMA, MAXIMA, MAXIMA]);
});

test('el premio crece cada vez más deprisa', () => {
  assert.equal(premio(0), 0);
  assert.equal(premio(4), 8);
  assert.equal(premio(14), 63);
});

test('en qué está en cada milisegundo', () => {
  const ver = (t: number) => { const m = momento(M, t); return [m.i, m.fase, m.premio]; };
  assert.deepEqual(ver(0), [0, 'arde', 0]);
  assert.deepEqual(ver(3999), [0, 'arde', 8]);
  assert.deepEqual(ver(4000), [0, 'pausa', 8]);
  assert.deepEqual(ver(4000 + PAUSA - 1), [0, 'pausa', 8]);
  assert.deepEqual(ver(4000 + PAUSA), [1, 'arde', 0]);
  assert.deepEqual(ver(explota(M, 1)), [1, 'pausa', 5]);
  assert.deepEqual(ver(explota(M, 2) - 1), [2, 'arde', 15]);
  assert.deepEqual(ver(explota(M, 2)), [2, 'fin', 15]);
  assert.deepEqual(ver(1e9), [2, 'fin', 15]);
  assert.equal(momento(M, 100).cambia, 4000);
  assert.equal(momento(M, 4100).cambia, 6500);
});

test('plantarse: decide el tiempo del toque', () => {
  const nada = [null, null, null];
  assert.deepEqual(plantar(M, nada, 3999), [8, null, null]);
  assert.equal(plantar(M, nada, 4000), nada);
  assert.equal(plantar(M, nada, 100), nada); // el premio aún es 0
  assert.equal(plantar(M, nada, 6600), nada);
  assert.equal(plantar(M, nada, 5000), nada);
  const uno = [3, null, null];
  assert.equal(plantar(M, uno, 2000), uno);
  assert.deepEqual(plantar(M, uno, 6500 + 2000), [3, 3, null]);
});

test('lo que se lleva, con y sin ayuda', () => {
  assert.deepEqual(ganado(M, [null, 2, null], false, 0), [null, 2, null]);
  assert.deepEqual(ganado(M, [null, 2, null], false, 4000), [0, 2, null]);
  assert.deepEqual(ganado(M, [null, null, null], true, Infinity), [2, 1, 4]);
});

test('nota, texto, validez y límite', () => {
  assert.equal(mecha.nota([12, 0, 30], { mechas: M }), -42);
  assert.equal(mecha.texto([12, 0, 30], { mechas: M }), '42 (12, 0 y 30)');
  assert.ok(mecha.valida([12, 0, 63]));
  for (const x of [null, '123', [1, 2], [1, 2, 3, 4], [1, 2, 64], [1, -1, 0], [1.5, 0, 0], [NaN, 0, 0], new Array(3)]) {
    assert.ok(!mecha.valida(x), String(x));
  }
  assert.equal(mecha.limite({ mechas: M }), 13000 + 2 * PAUSA + 6000);
});
