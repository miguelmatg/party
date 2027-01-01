import test from 'node:test';
import assert from 'node:assert/strict';
import { BICHOS, DURA, bichos, centro, cuenta, golpe, moscas, type Estado, type Reto } from '../src/juegos/moscas-reglas.ts';

const vacio: Estado = { dados: [], suma: 0, castigo: 0 };

test('el reto sale de azar y vez', () => {
  assert.deepEqual(moscas.reto(() => 0.5, 0), { semilla: 5e8, abejas: 4, lugar: 0 });
  assert.deepEqual(moscas.reto(() => 0.5, 4), { semilla: 5e8, abejas: 8, lugar: 1 });
});

test('los bichos: abejas, tiempos y sitios libres', () => {
  for (let semilla = 0; semilla < 300; semilla++) {
    for (const abejas of [4, 8]) {
      const reto = { semilla, abejas, lugar: 0 };
      const l = bichos(reto, false), con = bichos(reto, true);
      assert.equal(l.length, BICHOS);
      assert.equal(l.filter((b) => b.abeja).length, abejas);
      l.forEach((b, i) => {
        assert.ok(!b.abeja || (i >= 3 && !l[i - 1]!.abeja));
        assert.equal(b.sitio, con[i]!.sitio);
        assert.ok(b.sitio >= 0 && b.sitio < 12);
        assert.ok(con[i]!.sale + con[i]!.dura <= DURA);
        for (let j = 0; j < i; j++) if (l[j]!.sitio === b.sitio) assert.ok(con[j]!.sale + con[j]!.dura <= b.sale);
      });
      assert.equal(l[0]!.dura, 1600);
      assert.equal(l[BICHOS - 1]!.dura, abejas > 4 ? 900 : 1000);
    }
  }
  assert.equal(bichos({ semilla: 7, abejas: 2, lugar: 0 }, false, 6).filter((b) => b.abeja).length, 2);
});

test('golpear: radio, gracia de la abeja y mano hinchada', () => {
  const reto: Reto = { semilla: 3, abejas: 4, lugar: 0 };
  const l = bichos(reto, false);
  const en = (i: number, t: number, dx = 0, estado = vacio) => {
    const [x, y] = centro(l[i]!.sitio);
    return golpe(l, estado, false, t, x * 300 + dx, y * 360, 300, 360);
  };
  const mosca = l.findIndex((b) => !b.abeja), abeja = l.findIndex((b) => b.abeja);
  const m = l[mosca]!, a = l[abeja]!;
  assert.equal(en(mosca, m.sale + 500, 32).dado, mosca);
  assert.equal(en(mosca, m.sale + 500, 34).dado, -1);
  assert.equal(en(mosca, m.sale - 1).dado, -1);
  assert.equal(en(mosca, m.sale + m.dura).dado, -1);
  assert.equal(en(abeja, a.sale + 149).dado, -1);
  const picado = en(abeja, a.sale + 150);
  assert.equal(picado.estado.castigo, a.sale + 1150);
  assert.equal(en(mosca, m.sale + 500, 0, { ...vacio, castigo: m.sale + 501 }).dado, -1);
  const uno = en(mosca, m.sale + 500).estado;
  assert.equal(en(mosca, m.sale + 600, 0, uno).dado, -1);
  assert.deepEqual(cuenta(l, uno), { moscas: 1, abejas: 0, ms: 500 });
});

test('nota, texto y valida', () => {
  const j = { moscas: 18, abejas: 1, ms: 612 };
  assert.equal(moscas.nota(j, moscas.reto(Math.random, 0)), -15939);
  assert.equal(moscas.texto(j, moscas.reto(Math.random, 0)), '16 puntos · 18 moscas, 1 abeja');
  assert.equal(moscas.texto({ moscas: 1, abejas: 1, ms: 1 }, moscas.reto(Math.random, 0)), '-1 punto · 1 mosca, 1 abeja');
  assert.equal(moscas.texto({ moscas: 18, abejas: 0, ms: 1 }, moscas.reto(Math.random, 0)), '18 moscas');
  assert.ok(moscas.valida(j));
  for (const mal of [null, {}, { ...j, moscas: 32 }, { ...j, abejas: 9 }, { ...j, ms: 2401 }, { ...j, moscas: 1.5 }, { ...j, ms: -1 }]) assert.ok(!moscas.valida(mal));
});
