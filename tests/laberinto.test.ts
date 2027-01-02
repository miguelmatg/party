import test from 'node:test';
import assert from 'node:assert/strict';
import { laberinto, trazado, centro, mover, avance, choca, largo, TIEMPO, QUESO, type Estado, type Trazado } from '../src/juegos/laberinto-reglas.ts';

const NADA: Estado = { bandera: 0, lejos: 0, llega: false };
const recorre = (t: Trazado, ayuda: boolean, hasta: number) => {
  let p = centro(t, t.camino[0]!), e = NADA;
  for (let i = 1; i <= hasta; i++) {
    const q = centro(t, t.camino[i]!);
    const r = mover(t, ayuda, e, p, q.x - p.x, q.y - p.y);
    assert.ok(!r.choca);
    p = r.p; e = r.e;
  }
  return { p, e };
};

test('el reto: 4×5 la primera vez y 5×6 después', () => {
  assert.deepEqual(laberinto.reto(() => 0.5, 0), { c: 4, f: 5, semilla: 5e8 });
  assert.deepEqual(laberinto.reto(() => 0.5, 2), { c: 5, f: 6, semilla: 5e8 });
});

test('sin bucles, desde una esquina a lo más lejos y con el largo pedido', () => {
  for (const [c, f] of [[3, 4], [4, 5], [5, 6]] as const) {
    for (let semilla = 0; semilla < 300; semilla++) {
      const t = trazado({ c, f, semilla: semilla * 7919 });
      /* Árbol: abiertas justo c·f − 1 de las paredes interiores. */
      assert.equal(t.muros.length - 4, (c - 1) * f + c * (f - 1) - (c * f - 1));
      const [de, a] = largo(c);
      assert.ok(t.camino.length >= de && t.camino.length <= a, `${c}×${f} ${semilla}: ${t.camino.length}`);
      assert.ok([0, c - 1, c * (f - 1), c * f - 1].includes(t.camino[0]!));
      assert.ok(recorre(t, false, t.camino.length - 1).e.llega);
    }
  }
  assert.deepEqual(trazado({ c: 4, f: 5, semilla: 3 }), trazado({ c: 4, f: 5, semilla: 3 }));
});

test('no se atraviesa, y vuelve a la última bandera', () => {
  const t = trazado({ c: 4, f: 5, semilla: 11 });
  const { p, e } = recorre(t, false, 6);
  assert.equal(e.bandera, 4);
  for (const [dx, dy] of [[20, 0], [-20, 0], [0, 20], [0, -20]]) {
    const r = mover(t, false, e, p, dx!, dy!);
    assert.ok(r.choca);
    assert.deepEqual(r.p, centro(t, t.camino[4]!));
    assert.equal(r.e.bandera, 4);
    assert.ok(!r.e.llega);
  }
  assert.equal(recorre(t, true, 6).e.bandera, 6);
  /* Con ayuda se puede arrimar más. */
  const junto = { x: 0.06 + (QUESO + 0.1) / 2, y: 0.5 };
  assert.ok(choca(t, junto, QUESO) && !choca(t, junto, 0.1));
});

test('avance, nota, texto y validez', () => {
  const t = trazado({ c: 4, f: 5, semilla: 11 });
  assert.equal(avance(t, NADA), 0);
  assert.equal(avance(t, { ...NADA, lejos: t.camino.length - 1 }), 99);
  assert.equal(avance(t, { ...NADA, llega: true }), 100);
  const r = laberinto.reto(Math.random, 0);
  assert.ok(laberinto.nota({ ms: 29000, avance: 100 }, r) < laberinto.nota({ ms: TIEMPO, avance: 99 }, r));
  assert.ok(laberinto.nota({ ms: TIEMPO, avance: 70 }, r) < laberinto.nota({ ms: TIEMPO, avance: 60 }, r));
  assert.equal(laberinto.texto({ ms: 12340, avance: 100 }, r), '12,3 segundos');
  assert.equal(laberinto.texto({ ms: TIEMPO, avance: 70 }, r), 'Se queda al 70 %');
  assert.ok(laberinto.valida({ ms: 0, avance: 100 }));
  for (const x of [null, 3, {}, { ms: 1.5, avance: 1 }, { ms: -1, avance: 1 }, { ms: TIEMPO + 1, avance: 1 }, { ms: 1, avance: 101 }, { ms: 1 }]) assert.ok(!laberinto.valida(x));
  assert.equal(laberinto.limite(r), 33000);
});
