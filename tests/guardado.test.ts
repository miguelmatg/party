import test from 'node:test';
import assert from 'node:assert/strict';
import { recordado } from '../src/juegos/guardado.ts';

const caja = new Map<string, string>();
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    get length() { return caja.size; },
    key: (i: number) => [...caja.keys()][i] ?? null,
    getItem: (k: string) => caja.get(k) ?? null,
    setItem: (k: string, v: string) => void caja.set(k, v),
    removeItem: (k: string) => void caja.delete(k),
  },
});

test('recuerda lo de la partida y borra lo de las anteriores', () => {
  caja.clear();
  caja.set('party-id', '"m1"');
  assert.equal(recordado('a', () => 1).valor, 1);
  assert.equal(recordado('a', () => 2).valor, 1);
  const r = recordado('a', () => 2);
  r.cambiar(3);
  assert.equal(r.valor, 3);
  assert.equal(recordado('a', () => 2).valor, 3);
  assert.equal(recordado('b', () => 4).valor, 4);
  assert.deepEqual([...caja.keys()], ['party-id', 'party-partida-b']);
});

test('sin partida no guarda ni borra nada', () => {
  caja.clear();
  recordado('a', () => 1);
  const r = recordado('', () => 2);
  r.cambiar(5);
  assert.equal(r.valor, 5);
  assert.equal(recordado('', () => 2).valor, 2);
  assert.deepEqual([...caja.keys()], ['party-partida-a']);
});
