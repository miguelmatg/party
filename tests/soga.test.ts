import test from 'node:test';
import assert from 'node:assert/strict';
import { AYUDA, DURA, MINIMO, NORMAL, PESOS, RETARDO, RITMO, calendario, cerrados, fuerza, juzga, marcha, soga, type Luz, type Nivel } from '../src/juegos/soga-reglas.ts';
import { jugadasDuelo } from '../src/partida/reglas.ts';
import type { JugadaDuelo } from '../src/juegos/tipos.ts';

/* Al azar, pero siempre igual. */
function azar(semilla: number) {
  return () => (semilla = (semilla * 16807) % 2147483647) / 2147483647;
}
const reto = (nivel: Nivel = 1, semilla = 5) => ({ nivel, semilla });

test('el ritmo: cinco tramos cada vez más rápidos, según el nivel', () => {
  assert.equal(soga.reto(() => 0.5, 0).nivel, 1);
  for (const [nivel, factor] of [[0, 1.2], [1, 1], [2, 0.88]] as const) {
    const luces = calendario(reto(nivel), false);
    luces.forEach((l, i) => {
      const desde = i ? luces[i - 1]!.fin : 0, ciclo = l.fin - desde;
      const base = RITMO[Math.floor(desde / 4000)]! * factor;
      assert.ok(Math.abs(ciclo - base) <= base * 0.08 + 1, `${nivel}: ${ciclo} y ${base}`);
      assert.ok(Math.abs(l.fin - l.ini - Math.max(MINIMO, ciclo * 0.45)) <= 1);
      assert.ok(l.fin <= DURA);
    });
    for (let k = 0; k < 5; k++) assert.ok(luces.some((l) => l.tramo === k));
  }
  const normal = calendario(reto(), false), ayuda = calendario(reto(), true);
  assert.deepEqual(ayuda.map((l) => l.fin), normal.map((l) => l.fin));
  assert.ok(ayuda.every((l, i) => l.ini < normal[i]!.ini));
  assert.ok(calendario(reto(), false, true).length >= 600);
});

test('de mentira: tres, solo en difícil y sin ayuda', () => {
  for (let semilla = 0; semilla < 200; semilla++) {
    const falsos = calendario(reto(2, semilla), false).map((l, i) => (l.falso ? i : -1)).filter((i) => i >= 0);
    assert.equal(falsos.length, 3);
    assert.ok(falsos[1]! - falsos[0]! > 1 && falsos[2]! - falsos[1]! > 1);
    assert.ok(!calendario(reto(2, semilla), true).some((l) => l.falso));
    assert.ok(!calendario(reto(1, semilla), false).some((l) => l.falso));
  }
});

const luces: Luz[] = [1, 2, 3, 4, 5].map((k) => ({ ini: k * 500, fin: k * 500 + 400, tramo: 0 }));

test('tira cuanto antes más, una vez por encendido, y apagado resbala', () => {
  const vale = (t: number, ayuda = false) => juzga([t], luces, ayuda).golpes[0]!;
  assert.equal(vale(500), 1);
  assert.equal(vale(500 + 180 + RETARDO), 1);
  assert.ok(Math.abs(vale(900 + RETARDO) - NORMAL.piso) < 0.01);
  assert.equal(vale(499), -1);
  assert.equal(vale(901 + RETARDO), -1);
  assert.ok(vale(900 + AYUDA.gracia, true) >= 0.75);
  /* El segundo toque del mismo encendido resbala. */
  assert.deepEqual(juzga([600, 700], luces, false).golpes, [1, -1]);
  /* Resbalar a los 450 bloquea hasta 1150: se pierde el de los 1000. */
  assert.deepEqual(juzga([450, 1200], luces, false).golpes, [-1, -1]);
  assert.deepEqual(juzga([450, 700], luces, false).golpes, [-1, 0]);
  assert.equal(juzga([450, 1600], luces, false).golpes[1]! > 0, true);
  /* Con ayuda, un resbalón suelto bloquea 250 ms y no cuesta el siguiente. */
  assert.ok(juzga([450, 750], luces, true).golpes[1]! > 0);
  assert.equal(juzga([450, 750], luces, true).golpes[0], -1);
  assert.equal(fuerza(juzga([], luces, false).tramos), 0);
  assert.equal(juzga([600, 1100, 1600, 2100, 2600], luces, false).tramos[0], 100);
});

test('en el de mentira, tocar es resbalar, y no cuenta para el tramo', () => {
  const con: Luz[] = [{ ...luces[0]! }, { ...luces[1]!, falso: true }];
  const j = juzga([600, 1100], con, false);
  assert.deepEqual(j.golpes, [1, -1]);
  assert.equal(j.tramos[0], 100);
});

test('los tramos se cierran con su último encendido', () => {
  const l = calendario(reto(), false);
  assert.equal(cerrados(l, 0), 0);
  assert.equal(cerrados(l, DURA + AYUDA.gracia), 5);
});

/** La fuerza de muchas tandas: reacción normal, y de vez en cuando un toque de más. */
function tanda(r: () => number, l: Luz[], ayuda: boolean, media: number, sd: number, demas = 0) {
  const normal = () => media + sd * Math.sqrt(-2 * Math.log(r())) * Math.cos(2 * Math.PI * r());
  const toques: number[] = [];
  for (const x of l) {
    if (!x.falso) toques.push(x.ini + normal());
    if (r() < demas) toques.push(x.ini - 500 + r() * 1000);
  }
  return juzga(toques.sort((a, b) => a - b), l, ayuda).tramos;
}

test('simulación: aporrear no vale y la peque con ayuda gana a veces', () => {
  const r = azar(11), N = 300;
  let adulto = 0, gana = 0;
  const aporrea: Record<string, number> = {};
  for (let n = 0; n < N; n++) {
    const de = soga.reto(r, 0), l = calendario(de, false), la = calendario(de, true);
    const a = tanda(r, l, false, 250, 60);
    adulto += fuerza(a);
    if (marcha([[a], [tanda(r, la, true, 550, 150, 0.25)]]).gana === 1) gana++;
    for (let h = 3; h <= 12; h++) {
      const toques: number[] = [];
      for (let t = (r() * 1000) / h; t < DURA; t += (1000 / h) * (0.9 + 0.2 * r())) toques.push(t);
      for (const ayuda of [false, true]) {
        const k = `${h}${ayuda}`;
        aporrea[k] = (aporrea[k] ?? 0) + fuerza(juzga(toques, ayuda ? la : l, ayuda).tramos);
      }
    }
  }
  assert.ok(adulto / N > 85, `adulto: ${adulto / N}`);
  for (const k of Object.keys(aporrea)) assert.ok(aporrea[k]! < 0.2 * adulto, `${k}: ${aporrea[k]! / N}`);
  assert.ok(gana > 0.25 * N && gana < 0.4 * N, `gana la peque: ${gana / N}`);
});

const tr = (...t: number[]) => t;
test('cada tramo mueve la cuerda una muesca, y el último dos', () => {
  assert.deepEqual(PESOS, [1, 1, 1, 1, 2]);
  const m = marcha([[tr(90, 50, 50, 50, 50)], [tr(50, 51, 90, 50, 90)]]);
  assert.deepEqual(m.ganan, [0, null, 1, null, 1]);
  assert.equal(m.pos, 2);
  assert.equal(m.gana, 1);
  /* En medio, quien más suma; y si empatan, el 0. */
  assert.equal(marcha([[tr(50, 50, 51, 50, 50)], [tr(50, 50, 50, 50, 50)]]).gana, 0);
  assert.equal(marcha([[tr(50, 50, 50, 50, 50)], [tr(50, 50, 51, 50, 50)]]).gana, 1);
  assert.equal(marcha([[], []]).gana, 0);
});

const todos = (f: number) => [f, f, f, f, f];
test('se resuelve por equipos; quien sale no cuenta y quien no tira cuenta 0', () => {
  const j = (id: string, equipo: 0 | 1, f: number | null, fuera?: boolean): JugadaDuelo<{ tramos: number[] }> =>
    ({ id, papel: { equipo, indice: 0, tamanos: [2, 2] }, jugada: f === null ? null : { tramos: todos(f) }, fuera });
  const d = soga.resolver!([j('a', 0, 80), j('b', 0, null), j('c', 1, 50), j('d', 1, 40)], soga.reto(Math.random, 0));
  assert.equal(d.gana, 1);
  assert.deepEqual(d.textos, { a: 'Fuerza 80', b: 'No ha tirado', c: 'Fuerza 50', d: 'Fuerza 40' });
  assert.equal(soga.resolver!([j('a', 0, 60), j('b', 0, 0, true), j('c', 1, 50), j('d', 1, 50)], reto()).gana, 0);
  assert.deepEqual(soga.deVivo!({ tramos: todos(37), k: 2, tira: true }), { tramos: todos(37) });
});

test('sin jugada cuenta lo último en vivo; quien ha salido va marcado', () => {
  const papel = { equipo: 0, indice: 0, tamanos: [2, 2] };
  const p = { jugadores: [{ id: 'a', jugada: { tramos: todos(9) } }, { id: 'b' }], turno: { papeles: { a: papel, b: papel, c: papel }, ultimo: { a: { tramos: todos(1) }, b: { tramos: todos(3) } } } };
  assert.deepEqual(jugadasDuelo(p as any).map((j) => [j.jugada, !!j.fuera]), [[{ tramos: todos(9) }, false], [{ tramos: todos(3) }, false], [null, true]]);
});

test('lo que llega por la red', () => {
  assert.ok(soga.valida({ tramos: todos(0) }));
  assert.ok(soga.validaVivo!({ tramos: todos(100), k: 5, tira: false }));
  for (const x of [null, 5, {}, { tramos: [1] }, { tramos: todos(101) }, { tramos: todos(-1) }, { tramos: todos(1.5) }]) assert.ok(!soga.valida(x), JSON.stringify(x));
  for (const x of [null, {}, { tramos: todos(1), k: 6, tira: true }, { tramos: todos(1), k: 0 }]) assert.ok(!soga.validaVivo!(x), JSON.stringify(x));
});
