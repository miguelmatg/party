import test from 'node:test';
import assert from 'node:assert/strict';
import { ARRANCA, SIGUIENTE, TOPE, avance, frena, frenada, frenar, momento, raya, total, velocidad, BORDE, type Reto } from '../src/juegos/frena-reglas.ts';

const azar = (semilla: number) => () => (semilla = (semilla * 16807) % 2147483647) / 2147483647;
const reto: Reto = { v: 10, s: 3, salidas: [30, 26, 34] };

test('el reto: la primera vez en seco; luego cambia el suelo', () => {
  const suelos = new Set<number>();
  for (let i = 1; i < 300; i++) {
    const a = frena.reto(azar(i), 0), b = frena.reto(azar(i * 7), 1);
    assert.equal(a.v, 10);
    assert.equal(a.s, 3);
    assert.ok(b.v >= 10 && b.v <= 14 && Number.isInteger(b.v));
    suelos.add(b.s);
    for (const r of [a, b]) {
      assert.equal(new Set(r.salidas).size, 3);
      assert.ok(r.salidas.every((d) => d >= 26 && d <= 34));
    }
  }
  assert.deepEqual(Array.from(suelos).sort(), [3, 5, 7]);
});

test('lo que queda sale del instante del toque', () => {
  assert.deepEqual(frenada(30, 10, 3, 2000), { cm: 700, fin: 2600 });
  assert.equal(frenada(30, 10, 3, 2700).cm, 0);
  const cae = frenada(30, 10, 3, 2800);
  assert.equal(cae.cm, null);
  assert.ok(Math.abs(avance(10, 3, 2800, cae.fin) - 30) < 1e-6);
  assert.deepEqual(frenada(30, 10, 3, null), { cm: null, fin: 3000 });
  assert.ok(Math.abs(avance(10, 3, 2000, 9999) - 23) < 1e-9);
});

test('con ayuda, frenar en la raya deja a un metro', () => {
  const v = velocidad(reto, true);
  const freno = ((raya(reto) - (BORDE - 30)) / v) * 1000;
  assert.equal(frenada(30, v, 3, freno).cm, 100);
});

test('tres intentos seguidos; solo vale frenar en marcha y una vez', () => {
  const nada = [null, null, null];
  assert.equal(frenar(reto, false, nada, ARRANCA - 1), nada);
  assert.equal(frenar(reto, false, nada, ARRANCA + 3001), nada);
  const una = frenar(reto, false, nada, ARRANCA + 2000);
  assert.deepEqual(una, [2000, null, null]);
  assert.equal(frenar(reto, false, una, ARRANCA + 2100), una);
  const segundo = ARRANCA + 2600 + SIGUIENTE;
  assert.equal(momento(reto, false, una, segundo - 1).i, 0);
  assert.deepEqual(momento(reto, false, una, segundo + 10), { i: 1, u: 10, acabado: false });
  assert.ok(momento(reto, false, una, 1e9).acabado);
});

test('caben de sobra en el límite, también lo más lento', () => {
  const lento: Reto = { v: 10, s: 7, salidas: [34, 33, 32] };
  const tarde = [34, 33, 32].map((d) => ((d - 7) / 6.5) * 1000);
  assert.ok(total(lento, true, tarde) < frena.limite(lento) - 1000);
});

test('puntúa el mejor y tres caídas no valen', () => {
  assert.equal(frena.nota([null, 420, 42], reto), 42);
  assert.equal(frena.texto([null, 420, 42], reto), 'A 42 cm');
  assert.equal(frena.nula!([null, null, null], reto), true);
  assert.equal(frena.nula!([0, null, null], reto), false);
  assert.equal(frena.texto([null, null, null], reto), 'Tres veces al barranco');
  assert.ok(frena.valida([null, 0, TOPE]));
  for (const mal of [null, [1, 2], [1, 2, -1], [1, 2, TOPE + 1], [1, 2, 1.5], [1, 2, '3'], [1, 2, undefined]]) assert.ok(!frena.valida(mal));
});
