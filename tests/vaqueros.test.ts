import test from 'node:test';
import assert from 'node:assert/strict';
import { ENTRA_MS, ESPERA_MAX, ESPERA_MIN, FINAL_MS, TURNO_MS, duelos, medida, resolver, vaqueros, type Jugada } from '../src/juegos/vaqueros-reglas.ts';

const mesa = (a: Jugada | null, b: Jugada | null) => [a, b].map((jugada, i) => ({
  id: `j${i}`, jugada, papel: { equipo: i as 0 | 1, indice: 0, tamanos: [1, 1] as [number, number] },
}));

test('el reto: seis esperas distintas y en su rango; amagos desde la segunda vez', () => {
  for (const azar of [() => 0, () => 0.9999, Math.random]) {
    for (let vez = 0; vez < 2; vez++) {
      const r = vaqueros.reto(azar, vez);
      const todas = r.esperas[0].concat(r.esperas[1]);
      assert.equal(new Set(todas).size, 6);
      for (const e of todas) assert.ok(e >= ESPERA_MIN && e <= ESPERA_MAX, String(e));
      assert.equal(r.amagos.length, vez ? 3 : 0);
      r.amagos.forEach((a, i) => a.en.forEach((en, e) => assert.ok(en >= 600 && en <= r.esperas[e]![i]! - 700, String(en))));
    }
  }
});

test('lo que cuenta un toque, con ayuda y sin ella', () => {
  assert.deepEqual([99, 100, 310.4, 1299, 5000].map((ms) => medida(ms, false)), [-1, 100, 310, 1299, 1300]);
  assert.deepEqual([99, 200, 520, 1300].map((ms) => medida(ms, true)), [-1, 240, 338, 1300]);
});

test('se corta con dos ganados', () => {
  const m = mesa([200, 200, 200], [300, 300, 300]);
  assert.equal(duelos(m).length, 2);
  assert.deepEqual(resolver(m), { gana: 0, textos: { j0: '2 duelos · 0,20 s', j1: '0 duelos · 0,30 s' } });
});

test('adelantarse pierde; tablas por 15 ms o por adelantarse los dos', () => {
  assert.deepEqual(duelos(mesa([-1, 300, -1], [900, 315, -1])).map((d) => d.gana), [1, null, null]);
  assert.equal(duelos(mesa([300, 300, 300], [316, 1300, 1300]))[0]!.gana, 0);
});

test('a igualdad de duelos, menor suma; y si no, quien cayó en la casilla', () => {
  assert.equal(resolver(mesa([200, 900, 500], [300, 300, 500])).gana, 1);
  assert.equal(resolver(mesa([-1, -1, -1], [-1, -1, -1])).gana, 0);
  assert.equal(resolver(mesa(null, null)).gana, 0);
});

test('quien no ha jugado no gana', () => {
  assert.deepEqual(resolver(mesa([-1, -1, -1], null)), { gana: 0, textos: { j0: 'Siempre se adelanta', j1: '0 duelos' } });
  assert.deepEqual(resolver(mesa(null, [1300, 1300, -1])), { gana: 1, textos: { j0: '0 duelos', j1: '2 duelos' } });
  assert.deepEqual(duelos(mesa(null, null)).map((d) => d.gana), [null, null, null]);
});

test('validez y lo que dura el revelado', () => {
  for (const j of [[-1, 100, 1300], [240, 240, 240]]) assert.ok(vaqueros.valida(j));
  for (const x of [null, [], [100, 100], [99, 100, 100], [100, 100, 1301], [100.5, 100, 100], ['100', 100, 100], new Array(3), [0, 100, 100]]) {
    assert.ok(!vaqueros.valida(x), String(x));
  }
  assert.equal(vaqueros.revelado(mesa([200, 200, 200], [300, 300, 300]), vaqueros.reto(Math.random, 0)), ENTRA_MS + 2 * TURNO_MS + FINAL_MS);
});
