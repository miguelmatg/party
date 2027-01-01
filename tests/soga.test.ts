import test from 'node:test';
import assert from 'node:assert/strict';
import { DURA, MARGEN, MARGEN_AYUDA, PULSOS, fuerza, juzga, pulso, soga } from '../src/juegos/soga-reglas.ts';
import { jugadasDuelo } from '../src/partida/reglas.ts';
import type { JugadaDuelo } from '../src/juegos/tipos.ts';

test('el ritmo: de 90 a 150 pulsos por minuto en 15 s', () => {
  const ritmo = (k: number) => 60000 / (pulso(k + 1) - pulso(k));
  assert.ok(Math.abs(ritmo(1) - 93) < 2);
  assert.ok(Math.abs(ritmo(29) - 149) < 2);
  assert.equal(Math.round(pulso(30)), DURA);
  assert.equal(pulso(31) - pulso(30), 400);
  assert.equal(PULSOS.length, 29);
});

test('un toque tira solo a tiempo y una vez por pulso', () => {
  const p = pulso(5);
  assert.deepEqual(juzga([p, p + 20], false).golpes, [1, -0.75]);
  assert.ok(juzga([p + MARGEN - 1], false).suma > 0);
  assert.equal(juzga([p + MARGEN + 1], false).suma, -0.75);
  assert.equal(juzga([p - MARGEN - 1], false).suma, -0.75);
  assert.equal(MARGEN_AYUDA, 176);
  assert.ok(juzga([p + MARGEN_AYUDA - 1], true).suma > 0);
  assert.ok(juzga([p + MARGEN_AYUDA + 1], true).suma < 0);
});

/* Al azar, pero siempre igual. */
function azar(semilla: number) {
  return () => (semilla = (semilla * 16807) % 2147483647) / 2147483647;
}
/** La fuerza media de muchas tandas tocando con un error normal de `sd` ms. */
function humano(sd: number, ayuda = false) {
  const r = azar(7);
  const normal = () => Math.sqrt(-2 * Math.log(r())) * Math.cos(2 * Math.PI * r());
  let suma = 0;
  for (let n = 0; n < 500; n++) suma += fuerza(PULSOS.map((p) => p + normal() * sd), ayuda);
  return suma / 500;
}
/* Lo máximo que se saca tocando a ritmo fijo, sin oír el aro, empezando cuando sea. */
function fijo(ayuda: boolean) {
  let mejor = 0;
  for (let cada = 50; cada <= 1200; cada += 3) {
    for (let desde = 0; desde < cada; desde += 20) {
      const toques = [];
      for (let t = desde; t < DURA; t += cada) toques.push(t);
      mejor = Math.max(mejor, fuerza(toques, ayuda));
    }
  }
  return mejor;
}

test('simulación: perfecto > 50 ms > 90 ms > ritmo fijo y sin tocar', () => {
  const perfecto = fuerza(PULSOS, false), bien = humano(50), regular = humano(90);
  assert.equal(perfecto, 100);
  assert.ok(bien > 75 && bien < 92, `50 ms: ${bien}`);
  assert.ok(regular > 35 && regular < 60, `90 ms: ${regular}`);
  assert.ok(humano(90, true) > regular + 10, `90 ms con ayuda: ${humano(90, true)}`);
  assert.ok(fijo(false) <= 40, `fijo: ${fijo(false)}`);
  assert.ok(fijo(true) <= 40, `fijo con ayuda: ${fijo(true)}`);
  assert.equal(fuerza([], false), 0);
});

test('gana la mayor fuerza media; empatados, quien cayó en la casilla', () => {
  const j = (id: string, equipo: 0 | 1, f: number | null): JugadaDuelo<{ fuerza: number }> =>
    ({ id, papel: { equipo, indice: 0, tamanos: [2, 2] }, jugada: f === null ? null : { fuerza: f } });
  const d = soga.resolver!([j('a', 0, 80), j('b', 0, null), j('c', 1, 50), j('d', 1, 40)], {});
  assert.equal(d.gana, 1);
  assert.deepEqual(d.textos, { a: 'Fuerza 80', b: 'No ha tirado', c: 'Fuerza 50', d: 'Fuerza 40' });
  assert.equal(soga.resolver!([j('a', 0, 60), j('c', 1, 60)], {}).gana, 0);
});

test('quien sale no cuenta en la media de su equipo', () => {
  const j = (id: string, equipo: 0 | 1, f: number, fuera?: boolean) =>
    ({ id, papel: { equipo, indice: 0, tamanos: [2, 2] as [number, number] }, jugada: { fuerza: f }, fuera });
  assert.equal(soga.resolver!([j('a', 0, 60), j('b', 0, 0, true), j('c', 1, 50), j('d', 1, 50)], {}).gana, 0);
  assert.deepEqual(soga.deVivo!({ f: 37, tira: true }), { fuerza: 37 });
});

test('sin jugada cuenta lo último en vivo; quien ha salido va marcado', () => {
  const papel = { equipo: 0, indice: 0, tamanos: [2, 2] };
  const p = { jugadores: [{ id: 'a', jugada: { fuerza: 9 } }, { id: 'b' }], turno: { papeles: { a: papel, b: papel, c: papel }, ultimo: { a: { fuerza: 1 }, b: { fuerza: 3 } } } };
  assert.deepEqual(jugadasDuelo(p as any).map((j) => [j.jugada, !!j.fuera]), [[{ fuerza: 9 }, false], [{ fuerza: 3 }, false], [null, true]]);
});

test('lo que llega por la red', () => {
  assert.ok(soga.valida({ fuerza: 0 }));
  assert.ok(soga.validaVivo!({ f: 100, tira: false }));
  for (const x of [null, 5, {}, { fuerza: 101 }, { fuerza: -1 }, { fuerza: 1.5 }, { fuerza: '5' }]) assert.ok(!soga.valida(x), JSON.stringify(x));
  for (const x of [null, {}, { f: 101, tira: true }, { f: 5 }]) assert.ok(!soga.validaVivo!(x), JSON.stringify(x));
});
