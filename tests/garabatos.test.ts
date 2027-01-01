import test from 'node:test';
import assert from 'node:assert/strict';
import {
  garabatos, buscar, muestra, paraProbar, corta, lotesNuevos, juntar, lienzoVacio, validaVivo, validaDibujo,
  recortar, aligerar, castigo, MAX_NUMEROS, type Trazo, type Vivo,
} from '../src/juegos/garabatos-reglas.ts';
import { ALIAS, GRUPOS, MUESTRAS } from '../src/juegos/garabatos-palabras.ts';

function azarDe(s: number) { return () => (s = (s * 16807) % 2147483647) / 2147483647; }

test('unas 180 palabras en grupos, sin repetidas, y las de la práctica en la lista', () => {
  for (const g of GRUPOS) assert.ok(g.length >= 14);
  const todas = GRUPOS.flat();
  assert.ok(todas.length >= 170 && todas.length <= 195, String(todas.length));
  assert.equal(new Set(todas.map(corta)).size, todas.length);
  for (const m of MUESTRAS) assert.ok(todas.includes(m.palabra) && validaDibujo(m.trazos), m.palabra);
});

test('buscar: por el principio de cualquier palabra, sin tildes ni artículo, hasta 6', () => {
  assert.deepEqual(buscar(''), []);
  assert.deepEqual(buscar('  '), []);
  assert.deepEqual(buscar('xqz'), []);
  assert.equal(buscar('p').length, 6);
  assert.deepEqual(buscar('ARAÑA'), ['Una araña']);
  assert.deepEqual(buscar('leon'), ['Un león']);
  assert.deepEqual(buscar('frito'), ['Un huevo frito']);
  assert.deepEqual(buscar('un huevo  fr'), ['Un huevo frito']);
  assert.deepEqual(buscar('uevo'), []);
  assert.ok(buscar('ni').includes('Un copo de nieve'));
  assert.ok(!buscar('pez', ['Un pez']).includes('Un pez'));
  /* Escrita entera, cada una sale la primera. */
  for (const p of GRUPOS.flat()) assert.equal(buscar(corta(p))[0], p, p);
});

test('buscar: cada alias encuentra su palabra', () => {
  const todas = GRUPOS.flat();
  for (const [p, alias] of Object.entries(ALIAS)) {
    assert.ok(todas.includes(p), p);
    for (const a of alias.split('|')) assert.ok(buscar(a).includes(p), `${a} → ${p}`);
  }
  for (const [texto, p] of [['bicicleta', 'Una bici'], ['arco iris', 'Un arcoíris'], ['arcoiris', 'Un arcoíris'], ['televisión', 'Una tele'],
    ['puzzle', 'Un puzle'], ['puzle', 'Un puzle'], ['bus', 'Un autobús'], ['móvil', 'Un teléfono'], ['motocicleta', 'Una moto'],
    ['platillo volante', 'Un ovni'], ['gafas de sol', 'Unas gafas']]) {
    assert.equal(buscar(texto!)[0], p, texto);
  }
  assert.deepEqual(buscar('nave'), ['Un cohete', 'Un ovni']);
});

test('reto: seis del mismo grupo con la buena; no repite la palabra seguida', () => {
  for (let s = 1; s < 300; s++) {
    const azar = azarDe(s);
    let antes = '';
    for (let vez = 0; vez < 3; vez++) {
      const r = garabatos.reto(azar, vez);
      assert.equal(new Set(r.opciones).size, 6);
      assert.ok(r.opciones.includes(r.palabra));
      assert.ok(GRUPOS.some((g) => r.opciones.every((o) => g.includes(o))));
      assert.notEqual(r.palabra, antes);
      antes = r.palabra;
      const p = muestra(r, azar);
      assert.notEqual(p.reto.palabra, r.palabra);
      assert.ok(p.reto.opciones.includes(p.reto.palabra));
      assert.notEqual(paraProbar(r, azar), r.palabra);
    }
  }
  assert.ok(garabatos.reto(() => 1, 0).opciones.length === 6);
});

test('nota, texto y validez; solo puntúa el primero', () => {
  const r = { palabra: 'Un pez', opciones: [] };
  assert.equal(garabatos.nota({ ms: 12345 }, r), 123);
  assert.equal(garabatos.texto({ ms: 12345 }, r), 'Acierta en 12,3 s');
  assert.ok(garabatos.valida({ ms: 900 }));
  for (const x of [null, 5, {}, { ms: 0 }, { ms: '3' }, { ms: NaN }, { ms: 99999 }]) assert.ok(!garabatos.valida(x));
  assert.ok(garabatos.soloElPrimero);
  assert.equal(garabatos.textoProtagonista(true, r), 'Dibujaba un pez');
  assert.equal(garabatos.textoProtagonista(false, r), 'Nadie ha acertado: un pez');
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

test('la espera tras fallar crece, y con ayuda es el doble', () => {
  assert.deepEqual([1, 2, 3].map((n) => castigo(n)), [4000, 6000, 8000]);
  assert.deepEqual([1, 2, 3].map((n) => castigo(n, true)), [8000, 12000, 16000]);
});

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
