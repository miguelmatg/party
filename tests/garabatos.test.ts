import test from 'node:test';
import assert from 'node:assert/strict';
import {
  garabatos, opciones, muestra, paraProbar, corta, lotesNuevos, juntar, lienzoVacio, validaVivo, validaDibujo,
  recortar, aligerar, castigo, MAX_NUMEROS, type Trazo, type Vivo,
} from '../src/juegos/garabatos-reglas.ts';
import { GRUPOS, MUESTRAS } from '../src/juegos/garabatos-palabras.ts';

function azarDe(s: number) { return () => (s = (s * 16807) % 2147483647) / 2147483647; }

test('cinco grupos de 14 o más, sin palabras repetidas', () => {
  assert.equal(GRUPOS.length, 5);
  for (const g of GRUPOS) assert.ok(g.length >= 14);
  const todas = GRUPOS.flat();
  assert.equal(new Set(todas.map(corta)).size, todas.length);
  for (const m of MUESTRAS) assert.ok(todas.includes(m.palabra) && validaDibujo(m.trazos), m.palabra);
});

test('reto: doce del mismo grupo con la buena; no repite la palabra seguida', () => {
  for (let s = 1; s < 300; s++) {
    const azar = azarDe(s);
    let antes = '';
    for (let vez = 0; vez < 3; vez++) {
      const r = garabatos.reto(azar, vez);
      assert.equal(new Set(r.opciones).size, 12);
      assert.ok(r.opciones.includes(r.palabra));
      assert.ok(GRUPOS.some((g) => r.opciones.every((o) => g.includes(o))));
      assert.notEqual(r.palabra, antes);
      antes = r.palabra;
      const seis = opciones(r, true);
      assert.equal(new Set(seis).size, 6);
      assert.ok(seis.includes(r.palabra));
      const p = muestra(r, azar);
      assert.notEqual(p.reto.palabra, r.palabra);
      assert.ok(p.reto.opciones.includes(p.reto.palabra));
      assert.notEqual(paraProbar(r, azar), r.palabra);
    }
  }
  assert.ok(garabatos.reto(() => 1, 0).opciones.length === 12);
});

test('nota, texto y validez', () => {
  const r = garabatos.reto(azarDe(3), 0);
  assert.equal(garabatos.nota({ ms: 12345 }, r), 123);
  assert.equal(garabatos.texto({ ms: 12345 }, r), 'Acierta en 12,3 s');
  assert.ok(garabatos.valida({ ms: 900 }));
  for (const x of [null, 5, {}, { ms: 0 }, { ms: '3' }, { ms: NaN }, { ms: 99999 }]) assert.ok(!garabatos.valida(x));
  assert.equal(garabatos.textoProtagonista(false), 'Nadie lo ha acertado');
});

test('lo que llega en vivo se comprueba', () => {
  assert.ok(validaVivo({ t: 'todo', v: 1, tz: [] }));
  assert.ok(validaVivo({ t: 'lote', v: 1, i: 0, d: 0, c: 0, g: 16, p: [1, 2] }));
  for (const x of [null, 3, {}, { t: 'todo', v: 1 }, { t: 'todo', v: 1, tz: [null] }, { t: 'todo', v: 1, tz: [{ c: 9, g: 3, p: [] }] },
    { t: 'lote', v: 1, i: 0, d: 1, c: 0, g: 16, p: [1, 2] }, { t: 'lote', v: 1, i: -1, d: 0, c: 0, g: 16, p: [] },
    { t: 'lote', v: 1, i: 0, d: 0, c: 0, g: 16, p: [1] }, { t: 'lote', v: 1, i: 0, d: 0, c: 0, g: 16, p: [1, 2000] }]) {
    assert.ok(!validaVivo(x), JSON.stringify(x));
  }
});

const largo = (n: number, c = 0): Trazo => ({ c, g: 16, p: Array.from({ length: n }, (_, i) => i % 1000) });

test('los lotes rehacen el dibujo, aun repetidos o desordenados', () => {
  const final = [largo(900, 1), largo(40, 2), largo(2, 3)];
  const msj: Vivo[] = [];
  let enviados: number[] = [];
  /* Como en el móvil: el dibujo crece y se manda lo nuevo. */
  for (const tz of [[largo(10, 1)], [largo(500, 1)], [largo(900, 1), largo(8, 2)], final]) {
    const r = lotesNuevos(1, tz, enviados);
    msj.push(...r.lotes);
    enviados = r.enviados;
  }
  assert.ok(msj.every(validaVivo));
  assert.equal(lotesNuevos(1, final, enviados).lotes.length, 0);
  for (let s = 1; s < 50; s++) {
    const azar = azarDe(s);
    const l = lienzoVacio();
    const revuelto = msj.concat(msj).map((m) => [azar(), m] as const).sort((a, b) => a[0] - b[0]);
    juntar(l, { t: 'todo', v: 1, tz: [] });
    for (const [, m] of revuelto) juntar(l, m);
    assert.deepEqual(l.tz, final);
    assert.equal(l.espera.length, 0);
  }
});

test('deshacer, borrar y reconectar: manda el entero y lo viejo se ignora', () => {
  const l = lienzoVacio();
  const viejo = lotesNuevos(1, [largo(10), largo(10)], []).lotes;
  juntar(l, { t: 'todo', v: 1, tz: [] });
  viejo.forEach((m) => juntar(l, m));
  juntar(l, { t: 'todo', v: 2, tz: [largo(10)] });
  viejo.forEach((m) => juntar(l, m));
  assert.deepEqual(l.tz, [largo(10)]);
  /* Un lote de una versión que aún no ha llegado espera a su entero. */
  juntar(l, { t: 'lote', v: 3, i: 0, d: 0, c: 0, g: 16, p: [5, 5] });
  assert.deepEqual(l.tz, [largo(10)]);
  juntar(l, { t: 'todo', v: 3, tz: [] });
  assert.deepEqual(l.tz, [{ c: 0, g: 16, p: [5, 5] }]);
  /* Un entero a medias o antiguo no quita nada. */
  juntar(l, { t: 'todo', v: 3, tz: [] });
  juntar(l, { t: 'todo', v: 2, tz: [] });
  assert.equal(l.tz.length, 1);
});

test('el dibujo no pasa de lo que cabe', () => {
  const justo = [largo(100)];
  assert.equal(recortar(justo), justo);
  const r = recortar([largo(8000), largo(8000), largo(10)]);
  assert.equal(r.reduce((n, t) => n + t.p.length, 0), MAX_NUMEROS);
  assert.ok(validaDibujo(r));
});

test('la espera tras fallar crece', () => assert.deepEqual([1, 2, 3].map(castigo), [4000, 6000, 8000]));

/* Como en el papel: un punto por muestra si se ha movido 5 o más. */
function dibuja(muestras: number, porTrazo: number, salto: number) {
  const azar = azarDe(7);
  let tz: Trazo[] = [], x = 500, y = 500, rumbo = 0;
  for (let i = 0; i < muestras; i++) {
    if (i % porTrazo === 0) tz.push({ c: 0, g: 16, p: [x, y] });
    rumbo += azar() - 0.5;
    const nx = Math.round(x + salto * Math.cos(rumbo)), ny = Math.round(y + salto * Math.sin(rumbo));
    if (nx < 0 || nx > 1000 || ny < 0 || ny > 1000) { rumbo += Math.PI; continue; }
    if (Math.hypot(nx - x, ny - y) >= 5) { x = nx; y = ny; tz[tz.length - 1]!.p.push(x, y); }
    /* Al levantar el dedo. */
    if ((i + 1) % porTrazo === 0) tz = aligerar(tz);
  }
  return tz;
}

test('45 s sin parar a 120 puntos por segundo caben siempre', () => {
  for (const porTrazo of [45 * 120, 600, 120, 20]) {
    for (const salto of [6, 25, 90]) {
      const tz = dibuja(45 * 120, porTrazo, salto);
      assert.equal(recortar(tz), tz, `${porTrazo} ${salto}`);
      assert.ok(validaDibujo(tz), `${porTrazo} ${salto}`);
    }
  }
  /* La pantalla guarda hasta 4000 mensajes: un lote cada 80 ms queda muy por debajo. */
  assert.ok(45000 / 80 < 4000 / 5);
});

test('aligerar solo toca los dibujos grandes y deja los extremos', () => {
  const chico = [largo(100)];
  assert.equal(aligerar(chico), chico);
  const recta = { c: 0, g: 16, p: Array.from({ length: 5000 }, (_, i) => (i % 2 ? 0 : Math.floor(i / 10))) };
  assert.deepEqual(aligerar([recta])[0]!.p, [0, 0, 499, 0]);
});
