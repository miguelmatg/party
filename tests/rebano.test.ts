import test from 'node:test';
import assert from 'node:assert/strict';
import { rebano, recorridos, problemas, opciones, buenas, PRADOS, PASAN, CONTESTAR, RECARGO } from '../src/juegos/rebano-reglas.ts';

const azar = (x: number) => () => x;

test('el reto: la primera vez de 9 a 13 blancas; luego de 11 a 24, a veces contando negras', () => {
  let conNegras = 0;
  for (let i = 0; i < 2000; i++) {
    const a = rebano.reto(Math.random, 0);
    assert.ok(a.n >= 9 && a.n <= 13 && a.negras === 0);
    const b = rebano.reto(Math.random, 1 + (i % 3));
    assert.ok(b.n >= 11 && b.n <= 24);
    if (b.negras) { conNegras++; assert.ok(b.negras >= 5 && b.negras <= 10 && b.negras < b.n); }
  }
  assert.ok(conNegras > 700 && conNegras < 1300);
  assert.equal(rebano.reto(azar(0.999999), 1).n, 24);
});

test('las trayectorias: salen de la semilla, entran y salen a tiempo, se ven todas y no van pegadas', () => {
  for (let semilla = 0; semilla < 250; semilla++) {
    const reto = { n: 9 + (semilla % 16), semilla: semilla * 7919, negras: semilla % 2 ? 5 : 0 };
    const o = recorridos(reto);
    assert.equal(o.length, reto.n);
    assert.equal(o.filter((x) => x.negra).length, reto.negras);
    for (const x of o) {
      assert.ok(x.entra >= 0 && x.entra + x.tarda <= PASAN && x.tarda > 2500);
      assert.ok(x.y >= 0 && x.y <= 1);
    }
    for (const [w, h] of PRADOS) assert.deepEqual(problemas(o, w, h), { ocultas: 0, pegadas: 0 }, `semilla ${semilla}, ${w}×${h}`);
  }
  const r = { n: 24, semilla: 123, negras: 0 };
  assert.deepEqual(recorridos(r), recorridos(r));
  assert.ok(new Set(recorridos(r).map((x) => x.lado)).size === 2);
});

test('el rebaño pequeño de la práctica', () => {
  for (let semilla = 0; semilla < 100; semilla++) {
    const o = recorridos({ n: 3 + (semilla % 4), semilla, negras: 0 }, 6000);
    assert.ok(o.every((x) => x.entra + x.tarda <= 6000));
    for (const h of [162, 192]) assert.deepEqual(problemas(o, 288, h), { ocultas: 0, pegadas: 0 });
  }
});

test('las tres opciones: con la buena, distintas, positivas y no siempre en el mismo sitio', () => {
  const sitios = new Set<number>();
  for (let semilla = 0; semilla < 60; semilla++) {
    for (const n of [3, 6, 12, 24]) {
      const r = { n, semilla, negras: 0 };
      const o = opciones(r);
      assert.equal(new Set(o).size, 3);
      assert.ok(o.every((x) => x > 0));
      assert.ok(o.includes(buenas(r)));
      assert.deepEqual(o, [o[0]!, o[0]! + 1, o[0]! + 2]);
      if (n === 12) sitios.add(o.indexOf(12));
    }
  }
  assert.equal(sitios.size, 3);
});

test('nota, texto, validez y límite', () => {
  const r = { n: 15, semilla: 1, negras: 0 };
  assert.ok(rebano.nota({ n: 15, ms: 14000 }, r) < rebano.nota({ n: 14, ms: 100 }, r));
  assert.ok(rebano.nota({ n: 16, ms: 2000 }, r) < rebano.nota({ n: 14, ms: 2100 }, r));
  assert.equal(rebano.nota({ n: 14, ms: 2010 }, r), rebano.nota({ n: 16, ms: 2040 }, r));
  assert.equal(rebano.texto({ n: 15, ms: 1 }, r), '¡Las 15!');
  assert.equal(rebano.texto({ n: 14, ms: 1 }, r), 'Ha dicho 14, eran 15');
  assert.equal(rebano.texto({ n: 7, ms: 1 }, { ...r, negras: 7 }), '¡Las 7!');
  assert.ok(rebano.valida({ n: 0, ms: 0 }));
  assert.ok(rebano.valida({ n: 3, ms: CONTESTAR + RECARGO }));
  for (const x of [null, 5, '5', {}, { n: 1.5, ms: 1 }, { n: -1, ms: 1 }, { n: 100, ms: 1 }, { n: 3, ms: -1 }, { n: 3, ms: NaN }, { n: 3, ms: 1e9 }]) assert.ok(!rebano.valida(x));
  assert.ok(rebano.limite(r) > PASAN + CONTESTAR);
});
