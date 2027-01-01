import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { test } from 'node:test';
import { BASE, OP, PELO, PIEL, PRE, ROPA, azar, persona } from '../src/personaje/modelo.ts';
import type { Rasgos } from '../src/personaje/tipos.ts';

/* version.ts usa las constantes que pone Vite. */
Object.assign(globalThis, { __VERSION__: '0', __BUILD__: 'x' });
const { HECHOS, imagenDe } = await import('../src/personaje/hechos.ts');

const listas = Object.keys(OP) as (keyof typeof OP)[];
function valido(a: Rasgos) {
  for (const k of listas) assert.ok(OP[k].includes(a[k]), `${k}: ${a[k]}`);
  assert.ok(PIEL[a.piel] && PELO[a.colorPelo] && ROPA[a.colorRopa]);
}

test('los ocho hechos usan valores de las listas', () => {
  assert.equal(HECHOS.length, 8);
  assert.deepEqual(PRE.map((p) => p.n), HECHOS);
  for (const p of PRE) valido(p.a);
});

test('se empieza sin accesorios', () => {
  valido(BASE);
  assert.deepEqual([BASE.pelo, BASE.barba, BASE.gorro, BASE.extra], ['calvo', 'sin barba', 'nada', 'nada']);
});

test('al azar siempre sale algo válido', () => {
  for (let i = 0; i < 300; i++) valido(azar());
});

test('todas las opciones se pueden montar', () => {
  for (const k of listas) for (const v of OP[k]) assert.ok(persona({ ...BASE, [k]: v }).children.length);
});

test('las imágenes de los hechos están publicadas', () => {
  assert.ok(existsSync('public/img/base.webp'));
  for (const nombre of HECHOS) {
    for (const postura of ['quieto', 'salto'] as const) {
      const ruta = imagenDe({ tipo: 'hecho', nombre }, postura).split('?')[0];
      assert.ok(existsSync(`public/${ruta}`), ruta);
    }
  }
});

test('un personaje propio lleva sus imágenes', () => {
  const p = { tipo: 'propio', rasgos: BASE, quieto: 'data:q', salto: 'data:s' } as const;
  assert.equal(imagenDe(p, 'quieto'), 'data:q');
  assert.equal(imagenDe(p, 'salto'), 'data:s');
});
