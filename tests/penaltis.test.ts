import test from 'node:test';
import assert from 'node:assert/strict';
import { ELIGE_MS, ENTRA_MS, EXTRA_MS, FINAL_MS, TIRO_MS, cuantos, horario, penaltis, resolver, tiros, type Hueco, type Jugada } from '../src/juegos/penaltis-reglas.ts';

const reto = { tiros: [0, 0, 0, 0, 0] as Hueco[], paradas: [2, 2, 2, 2, 2] as Hueco[] };
const mesa = (portero: Jugada | null, ...tiran: (Jugada | null)[]) => [portero, ...tiran].map((jugada, i) => ({
  id: `j${i}`, jugada,
  papel: { equipo: (i ? 1 : 0) as 0 | 1, indice: i ? i - 1 : 0, tamanos: [1, tiran.length] as [number, number] },
}));

test('el reto: huecos de 0 a 2', () => {
  assert.deepEqual(penaltis.reto(() => 0, 0).tiros, [0, 0, 0, 0, 0]);
  assert.deepEqual(penaltis.reto(() => 1, 0).paradas, [2, 2, 2, 2, 2]);
});

test('los cinco tiros, por turnos', () => {
  assert.deepEqual([0, 1, 2].map((i) => cuantos(3, i)), [2, 2, 1]);
  assert.deepEqual([0, 1].map((i) => cuantos(2, i)), [3, 2]);
  assert.equal(cuantos(1, 0), 5);
  const t = tiros(mesa([0, 0, 0, 0, 0], [1, 1], [2, 2], [1]), reto);
  assert.deepEqual(t.map((x) => [x.de, x.tira]), [[0, 1], [1, 2], [2, 1], [0, 1]]);
});

test('se corta en cuanto está decidido', () => {
  /* Dos paradas seguidas: gana la portería. */
  const gana = mesa([1, 1, 1, 1, 1], [1, 1, 1, 1, 1]);
  assert.equal(tiros(gana, reto).length, 2);
  assert.deepEqual(resolver(gana, reto), { gana: 0, textos: { j0: 'Ha parado 2', j1: '0 goles de 2' } });
  /* Cuatro goles sin parar ninguna: ya no llega. */
  const no = mesa([2, 2, 2, 2, 2], [0, 0, 0, 0, 0]);
  assert.equal(tiros(no, reto).length, 4);
  assert.deepEqual(resolver(no, reto), { gana: 1, textos: { j0: 'Ha parado 0', j1: '4 goles de 4' } });
  /* Con una, hasta el último. */
  assert.equal(tiros(mesa([0, 2, 2, 2, 2], [0, 0, 0, 0, 0]), reto).length, 5);
});

test('lo que falta sale del reto', () => {
  assert.deepEqual(tiros(mesa(null, null), reto).map((x) => [x.tira, x.para]), [[0, 2], [0, 2], [0, 2], [0, 2]]);
  assert.deepEqual(tiros(mesa([0], [1]), reto).map((x) => [x.tira, x.para])[1], [0, 2]);
  assert.equal(resolver(mesa(null, null, null, null), { tiros: reto.tiros, paradas: reto.tiros }).textos.j3, 'No ha hecho falta');
});

test('al azar, la portería gana el 54 %', () => {
  const todas = Array.from({ length: 243 }, (_, n) => [0, 1, 2, 3, 4].map((i) => (Math.floor(n / 3 ** i) % 3) as Hueco));
  let gana = 0;
  for (const p of todas) for (const t of todas) if (resolver(mesa(p, t), reto).gana === 0) gana++;
  assert.equal(Math.round((100 * gana) / 243 ** 2), 54);
});

test('validez, límite y lo que dura el revelado', () => {
  for (const j of [[0], [0, 1, 2, 1, 0]]) assert.ok(penaltis.valida(j));
  for (const x of [null, '012', [], [3], [-1], [1.5], ['1'], [0, 0, 0, 0, 0, 0], new Array(3)]) {
    assert.ok(!penaltis.valida(x), String(x));
  }
  assert.ok(penaltis.limite(reto) > ELIGE_MS);
  const m = mesa([1, 1], [1, 1]);
  const h = horario(tiros(m, reto));
  assert.deepEqual(h, [{ empieza: ENTRA_MS, extra: 0 }, { empieza: ENTRA_MS + TIRO_MS, extra: EXTRA_MS }]);
  assert.equal(penaltis.revelado(m, reto), ENTRA_MS + 2 * TIRO_MS + EXTRA_MS + FINAL_MS);
});

test('el redoble largo: en todo tiro que pueda decidir, salga lo que salga', () => {
  const largos = (p: Jugada, t: Jugada) => horario(tiros(mesa(p, t), reto)).map((h) => h.extra > 0);
  /* Sin paradas, el cuarto (un gol lo decide), entre o no. */
  assert.deepEqual(largos([2, 2, 2, 2, 2], [0, 0, 0, 0, 0]), [false, false, false, true]);
  assert.deepEqual(largos([2, 2, 2, 0, 0], [0, 0, 0, 0, 0]), [false, false, false, true, true]);
  /* Con una parada, todos los que quedan. */
  assert.deepEqual(largos([0, 2, 2, 2, 2], [0, 0, 0, 0, 0]), [false, true, true, true, true]);
});
