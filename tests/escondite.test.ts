import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SITIOS, escondite, guion, reparto, resolver, type Jugada, type Reto } from '../src/juegos/escondite-reglas.ts';
import type { JugadaDuelo } from '../src/juegos/tipos.ts';

const reto: Reto = { sitio: 4, orden: [0, 1, 2, 3, 4, 5, 6, 7, 8], bichos: SITIOS.map(() => 'gato') };
function duelo(sitio: number | null, ...busca: (Jugada | null)[]): JugadaDuelo<Jugada>[] {
  const tamanos: [number, number] = [1, busca.length];
  return [{ id: 'e', papel: { equipo: 0, indice: 0, tamanos }, jugada: sitio === null ? null : [sitio] },
    ...busca.map((jugada, indice) => ({ id: `b${indice}`, papel: { equipo: 1 as const, indice, tamanos }, jugada }))];
}

test('el reto reparte los nueve sitios', () => {
  let n = 0;
  const r = escondite.reto(() => (n = (n + 0.37) % 1), 0);
  assert.ok(r.sitio >= 0 && r.sitio < 9);
  assert.deepEqual([...r.orden].sort(), [0, 1, 2, 3, 4, 5, 6, 7, 8]);
  assert.equal(r.bichos.length, 9);
});

test('valida de uno a cuatro sitios distintos', () => {
  assert.ok(escondite.valida([0]) && escondite.valida([8, 1, 2, 3]));
  for (const mal of [null, [], [9], [-1], [1.5], [1, 1], [0, 1, 2, 3, 4], 3]) assert.ok(!escondite.valida(mal));
});

test('gana quien se esconde si nadie mira en su sitio', () => {
  assert.equal(resolver(duelo(7, [0, 1, 2, 3]), reto).gana, 0);
  const d = resolver(duelo(7, [0, 1], [7, 2]), reto);
  assert.equal(d.gana, 1);
  assert.deepEqual(d.textos, { e: 'Te han pillado', b0: 'Nada', b1: '¡Pillado!' });
});

test('lo que falta sale del reto: 4 si busca uno, 5 entre todos si son más', () => {
  assert.equal(reparto(duelo(null, null), reto).sitio, 4);
  assert.deepEqual(reparto(duelo(0, [5]), reto).miran[0]!.sitios, [5, 0, 1, 2]);
  assert.deepEqual(reparto(duelo(0, null, [0, 1], null), reto).miran.map((m) => m.sitios), [[2, 3], [0, 1], [4]]);
  assert.deepEqual(reparto(duelo(0, null, null), reto).miran.map((m) => m.sitios.length), [3, 2]);
});

test('el revelado deja para el final el sitio del escondido', () => {
  for (const [sitio, hallado] of [[1, true], [8, false]] as const) {
    const g = guion(duelo(sitio, [0, 1], [2, 0], [3, 5]), reto);
    assert.equal(g.encontrado, hallado);
    assert.equal(g.pasos[g.pasos.length - 1]!.sitio, sitio);
    assert.equal(g.pasos[g.pasos.length - 1]!.sale, 'escondido');
    assert.equal(new Set(g.pasos.map((p) => p.sitio)).size, g.pasos.length);
    assert.ok(g.pasos.every((p, i) => p.abre > p.tiembla && (!i || p.tiembla > g.pasos[i - 1]!.abre)));
    assert.equal(escondite.revelado(duelo(sitio, [0, 1], [2, 0], [3, 5]), reto), g.total);
    assert.ok(g.total < 20000);
  }
});

test('el temblor largo no dice dónde está', () => {
  for (const sitio of [1, 8]) {
    const g = guion(duelo(sitio, [0, 1, 6], [2, 3]), reto);
    const miradas = g.pasos.length - (g.encontrado ? 0 : 1);
    const largos = g.pasos.slice(0, miradas).map((p) => p.abre - p.tiembla > 900);
    assert.ok(largos[miradas - 1]);
    assert.equal(largos.filter(Boolean).length, 2);
  }
});
