import test from 'node:test';
import assert from 'node:assert/strict';
import { enPunto, seEsconde, segundos, topeMs } from '../src/juegos/en-punto-reglas.ts';

test('el primer reto es 10; después, de 5 a 15 enteros sin repetir el anterior', () => {
  assert.equal(enPunto.reto(() => 0.9, 0), 10);
  const vistos = new Set<number>();
  for (const x of [0, 0.2, 0.35, 0.5, 0.7, 0.9, 0.999999, 1]) {
    for (let vez = 1; vez < 10; vez++) {
      const r = enPunto.reto(() => x, vez);
      assert.ok(Number.isInteger(r) && r >= 5 && r <= 15);
      vistos.add(r);
      for (const y of [0, 0.5, 0.99]) assert.notEqual(enPunto.reto(() => y, vez - 1), r);
    }
  }
  assert.ok(vistos.size > 8);
});

test('cuándo se esconde', () => {
  assert.equal(seEsconde(10, false), 3);
  assert.equal(seEsconde(10, true), 7);
  assert.equal(seEsconde(15, true), 7);
  assert.equal(seEsconde(8, true), 5);
  assert.equal(seEsconde(5, false), 2);
  assert.equal(seEsconde(5, true), 3);
});

test('nota, texto, validez y límite', () => {
  assert.equal(enPunto.nota(9820, 10), 18);
  assert.equal(enPunto.nota(10180, 10), 18);
  assert.equal(enPunto.texto(9820, 10), '9,82 segundos');
  assert.equal(segundos(10000), '10,00');
  assert.ok(enPunto.valida(9820));
  for (const x of [null, '9', NaN, Infinity, 0, -1, 99999]) assert.ok(!enPunto.valida(x));
  assert.equal(topeMs(10), 13000);
  assert.ok(enPunto.limite(10) > 13000);
  assert.ok(enPunto.valida(topeMs(15)));
});

test('pasarse es nulo; clavarlo en centésimas, no', () => {
  assert.ok(!enPunto.nula(9999, 10));
  assert.ok(!enPunto.nula(10004, 10));
  assert.ok(enPunto.nula(10005, 10));
  assert.equal(enPunto.texto(10340, 10), 'Se pasa: 10,34 segundos');
  assert.equal(enPunto.texto(10000, 10), '10,00 segundos');
  assert.ok(enPunto.frase(10).includes('Si te pasas, no vale'));
});
