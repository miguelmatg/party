import test from 'node:test';
import assert from 'node:assert/strict';
import { ELIGE_MS, REVELA_MS, completa, menos, partida, ronda, type Jugada, type Puerta } from '../src/juegos/menos-reglas.ts';

const mesa = (...j: Jugada[]) => j.map((jugada, i) => ({ id: `j${i}`, jugada }));
const siempre = (p: Puerta): Jugada => [p, p, p, p, p];

test('el reto: la primera vez, doble la quinta; después, una puerta por ronda', () => {
  const uno = menos.reto(() => 0.5, 0).valores;
  assert.deepEqual(uno, [[1, 1, 1], [1, 1, 1], [1, 1, 1], [1, 1, 1], [2, 2, 2]]);
  assert.deepEqual(menos.reto(() => 0.99, 1).valores, Array(5).fill([1, 1, 2]));
  assert.deepEqual(menos.reto(() => 0, 2).valores, Array(5).fill([2, 1, 1]));
});

test('cobra la puerta con menos gente, sin contar las vacías', () => {
  assert.deepEqual(ronda([0, 0, 1]).cobran, [false, true, false]);
  assert.deepEqual(ronda([0, 0, 0, 1, 1, 2, 2]).cobran, [false, true, true]);
  assert.deepEqual(ronda([0, 1, 2]).cobran, [true, true, true]);
  assert.deepEqual(ronda([2, 2, 2]).cobran, [false, false, false]);
});

test('nota y texto de todos a la vez', () => {
  const reto = menos.reto(() => 0, 0);
  assert.deepEqual(menos.conjunta!(mesa(siempre(0), siempre(0), siempre(1)), reto), {
    j0: { nota: 0, texto: '0 estrellas' }, j1: { nota: 0, texto: '0 estrellas' }, j2: { nota: -6, texto: '6 estrellas' },
  });
  assert.ok(Object.is(menos.conjunta!(mesa(siempre(0), siempre(0), siempre(1)), reto).j0!.nota, 0));
  assert.deepEqual(partida(mesa(siempre(0), siempre(1), siempre(1)), reto).map((r) => r.llevan[0]), [1, 2, 3, 4, 6]);
  /* Siempre juntos: nadie puntúa. */
  assert.deepEqual(menos.conjunta!(mesa(siempre(2), siempre(2), siempre(2)), reto).j1, { nota: null, texto: '0 estrellas' });
});

test('lo que falta, al azar; sin elegir nada, null', () => {
  assert.equal(completa([], () => 0), null);
  assert.deepEqual(completa([2, 1], () => 0), [2, 1, 0, 0, 0]);
});

test('validez y tiempos', () => {
  assert.ok(menos.valida([0, 1, 2, 1, 0]));
  for (const x of [null, '01210', [], [0, 1, 2, 1], [0, 1, 2, 1, 3], [0, 1, 2, 1, '0'], new Array(5)]) {
    assert.ok(!menos.valida(x), String(x));
  }
  assert.ok(menos.limite(menos.reto(() => 0, 0)) > ELIGE_MS);
  assert.equal(REVELA_MS, 14500);
});
