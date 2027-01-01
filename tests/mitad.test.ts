import test from 'node:test';
import assert from 'node:assert/strict';
import { FORMAS, area, centro, colocada, cuerdas, recortar, toca, type Linea, type Punto } from '../src/juegos/mitad-formas.ts';
import { CORTE_MS, PAUSA_MS, alDia, corte, deprueba, mitad, reparto } from '../src/juegos/mitad-reglas.ts';

const CUADRADO: Punto[] = [[20, 20], [80, 20], [80, 80], [20, 80]];
/* Una U: el corte horizontal por arriba deja dos brazos sueltos a un lado. */
const U: Punto[] = [[0, 0], [10, 0], [10, 40], [30, 40], [30, 0], [40, 0], [40, 60], [0, 60]];

test('el cuadrado por el centro reparte 50', () => {
  for (const l of [[50, 0, 50, 100], [0, 50, 100, 50], [0, 0, 100, 100], [50, 50, 63, 71]] as Linea[]) assert.equal(reparto(CUADRADO, l), 50);
  assert.equal(reparto(CUADRADO, [35, 0, 35, 100]), 25);
});

test('en formas no convexas el área de cada lado es exacta', () => {
  const l: Linea = [0, 20, 40, 20];
  assert.equal(Math.abs(area(recortar(U, l, 1))) + Math.abs(area(recortar(U, l, -1))), Math.abs(area(U)));
  assert.equal(Math.abs(area(recortar(U, l, -1))), 400);
  assert.equal(cuerdas(U, l).length, 2);
});

test('en todas las formas, giradas, los dos lados suman el total', () => {
  FORMAS.forEach((_, n) => {
    for (const giro of [-45, 0, 30]) {
      const { poli } = colocada(n, giro);
      const total = Math.abs(area(poli));
      assert.ok(total > 1000, `forma ${n}`);
      for (const [x, y] of poli) assert.ok(Math.hypot(x - 50, y - 50) <= 41.001);
      for (let i = 0; i < 60; i++) {
        const l: Linea = [50 + 30 * Math.cos(i), 50 + 30 * Math.sin(i * 1.7), 50 + 20 * Math.sin(i * 2.3), 50 + 25 * Math.cos(i * 3.1)];
        const suma = Math.abs(area(recortar(poli, l, 1))) + Math.abs(area(recortar(poli, l, -1)));
        assert.ok(Math.abs(suma - total) < 1e-6, `forma ${n}, línea ${i}`);
      }
    }
  });
});

test('una línea por el centro (la ayuda) reparte casi por igual', () => {
  FORMAS.forEach((f, n) => {
    const { poli } = colocada(n, 0), [x, y] = centro(poli);
    for (let a = 0; a < 180; a += 5) {
      const p = reparto(poli, [x, y, x + Math.cos((a * Math.PI) / 180), y + Math.sin((a * Math.PI) / 180)]);
      assert.ok(p >= 38, `${f.nombre} a ${a}°: ${p}`);
    }
  });
});

test('un trazo corto o que no toca no gasta el corte', () => {
  assert.equal(corte(CUADRADO, [50, 45, 50, 52]), null);
  assert.equal(corte(CUADRADO, [50, 0, 50, 15]), null);
  assert.ok(!toca(CUADRADO, [50, 0, 50, 15]));
  assert.equal(corte(CUADRADO, [50, 10, 50, 40]), 50);
  assert.equal(corte(CUADRADO, [20.2, 0, 20.2, 100]), null);
});

test('los cortes sin hacer se pierden a los 12 s', () => {
  const m = { cortes: [], desde: 1000 };
  assert.equal(alDia(m, 1000 + CORTE_MS - 1), m);
  assert.deepEqual(alDia(m, 1000 + CORTE_MS), { cortes: [{ p: 0, linea: null }], desde: 1000 + CORTE_MS + PAUSA_MS });
  assert.equal(alDia(m, 1e9).cortes.length, 3);
});

test('reto: tres formas distintas, de fácil a difícil, y otras al repetir', () => {
  for (let vez = 0; vez < 4; vez++) {
    for (const x of [0, 0.4, 0.6, 0.999999, 1]) {
      const r = mitad.reto(() => x, vez);
      r.formas.forEach((f, i) => assert.ok(Math.floor(f / 4) === i && f < FORMAS.length));
      r.giros.forEach((g) => assert.ok(Number.isInteger(g) && Math.abs(g) <= 45));
      for (const y of [0, 0.99]) for (const f of mitad.reto(() => y, vez + 1).formas) assert.ok(!r.formas.includes(f));
    }
  }
});

test('nota, texto, validez y límite', () => {
  const r = mitad.reto(() => 0, 0);
  assert.equal(mitad.nota([49.2, 47, 50], r), 38);
  assert.equal(mitad.nota([0, 0, 0], r), 1500);
  assert.equal(mitad.texto([49.2, 47, 50], r), '49,2, 47,0 y 50,0');
  assert.ok(mitad.valida([49.2, 0, 50]));
  for (const x of [null, 1, [1, 2], [1, 2, 3, 4], [50.1, 0, 0], [-1, 0, 0], [1.25, 0, 0], ['1', 0, 0], [NaN, 0, 0]]) assert.ok(!mitad.valida(x));
  assert.ok(mitad.limite(r) > 3 * (CORTE_MS + PAUSA_MS));
});

test('la práctica nunca usa las formas del reto', () => {
  const r = mitad.reto(() => 0.5, 0);
  for (const x of [0, 0.4, 0.7, 0.999999, 1]) {
    deprueba(r, () => x).formas.forEach((f, i) => assert.ok(Math.floor(f / 4) === i && f !== r.formas[i]));
  }
});
