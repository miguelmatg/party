import test from 'node:test';
import assert from 'node:assert/strict';
import { alVolver, barajar, eco, nota, siguiente, ENTREGA, MARGEN, QUIETO, LIMITE, TOPE } from '../src/juegos/eco-reglas.ts';

test('la serie: doce de 0 a 3 y nunca tres iguales seguidos', () => {
  for (const x of [0, 0.3, 0.5, 0.7, 0.999999, 1]) {
    const { serie } = eco.reto(() => x, 0);
    assert.equal(serie.length, TOPE);
    assert.ok(serie.every((c, i) => c >= 0 && c <= 3 && !(c === serie[i - 1] && c === serie[i - 2])));
  }
  assert.notEqual(siguiente([2, 2], () => 0.6), 2);
});

test('barajar no pierde ningún color', () => {
  for (const x of [0, 0.4, 0.999999, 1]) assert.deepEqual(barajar(() => x).sort(), [0, 1, 2, 3]);
});

test('las notas se aceleran y la ayuda las frena', () => {
  assert.equal(nota(3, false), 550);
  assert.equal(nota(12, false), 300);
  assert.equal(nota(2, false), 550);
  assert.equal(nota(30, false), 300);
  assert.equal(nota(3, true), 825);
});

test('nota, texto, validez y límite', () => {
  assert.ok(eco.nota({ n: 7, ms: 90000 }, { serie: [] }) < eco.nota({ n: 6, ms: 1000 }, { serie: [] }));
  assert.ok(eco.nota({ n: 6, ms: 900 }, { serie: [] }) < eco.nota({ n: 6, ms: 1000 }, { serie: [] }));
  assert.equal(eco.nota({ n: 6, ms: 1010 }, { serie: [] }), eco.nota({ n: 6, ms: 1040 }, { serie: [] }));
  assert.equal(eco.texto({ n: 7, ms: 1 }, { serie: [] }), 'Ha llegado a 7');
  assert.ok(eco.valida({ n: 3, ms: 0 }));
  for (const x of [null, 5, 'a', {}, { n: 0, ms: 1 }, { n: 13, ms: 1 }, { n: 3.5, ms: 1 }, { n: 3, ms: -1 }, { n: 3, ms: 1e9 }, { n: 3 }]) assert.ok(!eco.valida(x));
  assert.equal(eco.limite({ serie: [] }), LIMITE);
  assert.ok(ENTREGA < LIMITE);
});

test('al volver: sigue en plazo; la serie cortada se enseña una sola vez más', () => {
  const turno = { ultimo: 1000, mostrando: false, cortado: false };
  assert.equal(alVolver(turno, 1000 + QUIETO + MARGEN - 1), 'sigue');
  assert.equal(alVolver(turno, 1000 + QUIETO + MARGEN), 'tarde');
  assert.equal(alVolver({ ultimo: null, mostrando: false, cortado: true }, 0), 'muestra');
  assert.equal(alVolver({ ultimo: null, mostrando: true, cortado: false }, 0), 'repite');
  assert.equal(alVolver({ ultimo: null, mostrando: true, cortado: true }, 0), 'fallo');
});
