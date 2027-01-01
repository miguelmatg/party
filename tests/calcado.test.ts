import test from 'node:test';
import assert from 'node:assert/strict';
import { calcado, comparar, guias, modelo, simplificar, MAXIMO, type Reto } from '../src/juegos/calcado-reglas.ts';
import { DIBUJOS } from '../src/juegos/calcado-dibujos.ts';
import { validaTrazos, type Trazo } from '../src/juegos/papel-trazos.ts';

const azar = (s: number) => () => ((s = (s * 16807) % 2147483647) / 2147483647);
const lim = (v: number) => Math.max(0, Math.min(1000, Math.round(v)));
const mover = (t: Trazo, f: (x: number, y: number) => number[]): Trazo => {
  const p: number[] = [];
  for (let i = 0; i < t.p.length; i += 2) p.push(...f(t.p[i]!, t.p[i + 1]!).map(lim));
  return { ...t, p };
};
/* Como sale del dedo (un punto cada 12) y con mal pulso. */
function temblando(reto: Reto, r: () => number): Trazo[] {
  return modelo(reto).map((t) => {
    const p = [t.p[0]!, t.p[1]!];
    for (let i = 2; i < t.p.length; i += 2) {
      const ax = t.p[i - 2]!, ay = t.p[i - 1]!, n = Math.ceil(Math.hypot(t.p[i]! - ax, t.p[i + 1]! - ay) / 12);
      for (let k = 1; k <= n; k++) p.push(ax + ((t.p[i]! - ax) * k) / n, ay + ((t.p[i + 1]! - ay) * k) / n);
    }
    let f = r() * 6;
    return mover({ ...t, p }, (x, y) => { f += 0.35; return [x + 14 * Math.sin(f) + (r() - 0.5) * 12, y + 14 * Math.cos(f * 1.3) + (r() - 0.5) * 12]; });
  });
}
function garabatos(r: () => number): Trazo[][] {
  const raya: number[] = [], cruz: number[] = [], loco: number[] = [], rizos: number[] = [];
  for (let y = 60, i = 0; y <= 940; y += 45, i++) raya.push(i % 2 ? 940 : 60, y, i % 2 ? 60 : 940, y);
  for (let x = 60, i = 0; x <= 940; x += 60, i++) cruz.push(x, i % 2 ? 940 : 60, x, i % 2 ? 60 : 940);
  for (let i = 0; i < 160; i++) loco.push(lim(50 + r() * 900), lim(50 + r() * 900));
  for (let y = 120; y <= 880; y += 150) for (let a = 0; a < 40; a++) rizos.push(lim(100 + a * 20 + 70 * Math.cos(a)), lim(y + 70 * Math.sin(a)));
  return [[raya], [raya, cruz], [loco], [rizos]].map((g) => g.map((p) => ({ c: 0, g: 16, p })));
}
/* La primera mitad de lo que se habría dibujado. */
function aMedias(t: Trazo[]): Trazo[] {
  let q = t.reduce((a, s) => a + s.p.length, 0) / 2;
  return t.flatMap((s) => {
    const n = Math.max(0, Math.min(s.p.length, Math.floor(q / 2) * 2));
    q -= n;
    return n >= 4 ? [{ ...s, p: s.p.slice(0, n) }] : [];
  });
}
const cada = (f: (reto: Reto, nombre: string, i: number) => void) => DIBUJOS.forEach((d, i) => {
  for (const espejo of [false, true]) f({ dibujo: i, espejo }, d.nombre + (espejo ? ' (espejo)' : ''), i);
});
const ver = (t: Trazo[], reto: Reto) => comparar(simplificar(t), reto).n;

test('los dibujos: catorce, de 3 a 8 trazos, dentro del papel y de tamaño parecido', () => {
  assert.equal(DIBUJOS.length, 14);
  for (const d of DIBUJOS) {
    assert.ok(d.trazos.length >= 3 && d.trazos.length <= 8, `${d.nombre}: ${d.trazos.length}`);
    const t = d.trazos.map((p) => ({ c: 0, g: 16, p }));
    assert.ok(validaTrazos(t, MAXIMO), d.nombre);
    const x = d.trazos.flatMap((p) => p.filter((_, i) => i % 2 === 0)), y = d.trazos.flatMap((p) => p.filter((_, i) => i % 2));
    assert.ok(Math.max(Math.max(...x) - Math.min(...x), Math.max(...y) - Math.min(...y)) > 700, d.nombre);
  }
});

test('el modelo da 100; tembloroso, movido o más pequeño, más de 80', () => {
  cada((reto, nombre, i) => {
    assert.equal(ver(modelo(reto), reto), 100, nombre);
    const t = temblando(reto, azar(11 + i));
    for (const [como, s] of [['temblor', t], ['desplazado', t.map((x) => mover(x, (a, b) => [a + 120, b - 90]))],
      ['pequeño', t.map((x) => mover(x, (a, b) => [a * 0.45 + 40, b * 0.45 + 500]))]] as const) {
      const n = ver(s, reto);
      assert.ok(n > 80, `${nombre}, ${como}: ${n}`);
    }
  });
});

test('a medias queda a medias', () => {
  cada((reto, nombre, i) => {
    const n = ver(aMedias(temblando(reto, azar(11 + i))), reto);
    assert.ok(n > 30 && n < 80, `${nombre}: ${n}`);
  });
});

test('un garabato que lo llena todo, menos de 35', () => {
  cada((reto, nombre, i) => {
    garabatos(azar(5 + i)).forEach((g, k) => {
      const n = ver(g, reto);
      assert.ok(n < 35, `${nombre}, garabato ${k}: ${n}`);
    });
  });
});

test('otro dibujo, menos de 55', () => {
  cada((reto, nombre, i) => {
    for (let k = 0; k < DIBUJOS.length; k++) {
      if (k === i) continue;
      for (const espejo of [false, true]) {
        const n = ver(modelo({ dibujo: k, espejo }), reto);
        assert.ok(n < 55, `${nombre} y ${DIBUJOS[k]!.nombre}: ${n}`);
      }
    }
  });
});

test('un solo punto o nada, 0', () => {
  cada((reto) => {
    assert.equal(ver([{ c: 0, g: 16, p: [500, 500] }], reto), 0);
    assert.equal(ver([], reto), 0);
  });
});

test('reto, nota, texto, validez y límite', () => {
  for (let vez = 0; vez < 6; vez++) {
    for (const x of [0, 0.3, 0.999999, 1]) {
      const r = calcado.reto(() => x, vez);
      assert.ok(Number.isInteger(r.dibujo) && r.dibujo >= 0 && r.dibujo < 14);
      for (const y of [0, 0.5, 1]) assert.notEqual(calcado.reto(() => y, vez + 1).dibujo, r.dibujo);
    }
  }
  const reto = { dibujo: 0, espejo: false }, j = { trazos: modelo(reto) };
  assert.equal(calcado.nota(j, reto), -100);
  assert.equal(calcado.texto(j, reto), '100 % igual');
  assert.ok(calcado.valida(j));
  for (const x of [null, 1, {}, { trazos: [] }, { trazos: [{ c: 0, g: 16, p: [1] }] }, { trazos: [{ c: 0, g: 16, p: Array(1202).fill(1) }] }]) {
    assert.ok(!calcado.valida(x));
  }
  assert.ok(calcado.limite(reto) >= 36000);
});

test('lo que se manda cabe, por mucho que se dibuje', () => {
  const r = azar(3);
  const mucho = [{ c: 0, g: 16, p: Array.from({ length: 6000 }, () => lim(r() * 1000)) }];
  assert.ok(validaTrazos(simplificar(mucho), MAXIMO));
  const toques = Array.from({ length: 900 }, () => ({ c: 0, g: 16, p: [lim(r() * 1000), 5] }));
  assert.ok(validaTrazos(simplificar(toques), MAXIMO));
  assert.deepEqual(simplificar([{ c: 0, g: 16, p: [0, 0, 500, 1, 1000, 0] }])[0]!.p, [0, 0, 1000, 0]);
});

test('los puntos de guía están sobre el modelo', () => {
  cada((reto, nombre) => {
    const todos = modelo(reto).flatMap((t) => t.p);
    const g = guias(reto);
    assert.ok(g.length >= 4, nombre);
    for (const [x, y] of g) assert.ok(todos.some((v, i) => i % 2 === 0 && v === x && todos[i + 1] === y), nombre);
  });
});

const largoDe = (p: number[]) => p.reduce((n, v, i) => (i < 2 || i % 2 ? n : n + Math.hypot(v - p[i - 2]!, p[i + 1]! - p[i - 1]!)), 0);

test('repasar el dibujo casi no resta, y olvidar un trazo resta más', () => {
  cada((reto, nombre, i) => {
    const m = modelo(reto);
    assert.equal(ver([...m, ...m], reto), 100, nombre);
    const t = temblando(reto, azar(11 + i));
    const repasado = ver([...t, ...temblando(reto, azar(97 + i))], reto);
    assert.ok(repasado >= 93, `${nombre}, repasado: ${repasado}`);
    const total = m.reduce((n, x) => n + largoDe(x.p), 0);
    t.forEach((_, k) => {
      /* Los trazos muy cortos (un ojo, la punta) apenas se notan. */
      if (largoDe(m[k]!.p) < total * 0.08) return;
      const sin = ver(t.filter((_, n) => n !== k), reto);
      assert.ok(sin < repasado, `${nombre} sin el trazo ${k}: ${sin}, repasado ${repasado}`);
    });
  });
});

test('un giro de 5 o 10 grados apenas resta', () => {
  cada((reto, nombre, i) => {
    const t = temblando(reto, azar(11 + i));
    for (const grados of [-10, -5, 5, 10]) {
      const c = Math.cos((grados * Math.PI) / 180), s = Math.sin((grados * Math.PI) / 180);
      const n = ver(t.map((x) => mover(x, (a, b) => [500 + (a - 500) * c - (b - 500) * s, 500 + (a - 500) * s + (b - 500) * c])), reto);
      assert.ok(n > 88, `${nombre}, ${grados}°: ${n}`);
    }
  });
});

test('prepara calcula una vez y nota y texto lo aprovechan', () => {
  const reto = { dibujo: 0, espejo: false };
  const j = { trazos: modelo(reto) };
  calcado.prepara(j, reto);
  /* Si se volviera a comparar, ya no daría 100. */
  j.trazos = [];
  assert.equal(calcado.nota(j, reto), -100);
  assert.equal(calcado.texto(j, reto), '100 % igual');
  assert.equal(calcado.nota(j, { dibujo: 1, espejo: false }), -0);
});

test('puntuar es rápido aunque el papel esté lleno', () => {
  const r = azar(3), lleno = [{ c: 0, g: 16, p: Array.from({ length: MAXIMO }, () => lim(r() * 1000)) }];
  for (let i = 0; i < 20; i++) comparar(lleno, { dibujo: 0, espejo: false });
  const antes = performance.now();
  cada((reto) => comparar(lleno, reto));
  const media = (performance.now() - antes) / (DIBUJOS.length * 2);
  /* Holgado: en una máquina cargada no debe fallar por poco. */
  assert.ok(media < 60, `${media} ms`);
});
