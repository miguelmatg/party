/* Cada juego y cada variante tiene su texto y su archivo, y no sobra ninguno (docs/voz.md). */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { DUELOS, JUEGOS } from '../src/juegos/catalogo.ts';
import { enPunto } from '../src/juegos/en-punto-reglas.ts';
import { rebano } from '../src/juegos/rebano-reglas.ts';

const raiz = new URL('../', import.meta.url);
const textos: Record<string, string> = JSON.parse(readFileSync(new URL('arte/sonido/voz.json', raiz), 'utf8'));

/* Los retos que pueden salir: se recorre el azar de varias veces. */
const claves = <R>(juego: { reto(azar: () => number, vez: number): R; voz?(reto: R): string }) => {
  const todas: string[] = [];
  for (let vez = 0; vez < 3; vez++) {
    for (let i = 0; i < 200; i++) {
      let x = i / 200;
      todas.push(juego.voz!(juego.reto(() => (x = (x + 0.37) % 1), vez)));
    }
  }
  return todas;
};

test('claves, textos y archivos de la voz cuadran', () => {
  const VARIAN: Record<string, string[]> = { 'en-punto': claves(enPunto), rebano: claves(rebano) };
  const usadas = JUEGOS.concat(DUELOS).reduce<string[]>((l, j) => l.concat(VARIAN[j.id] ?? j.id), []);
  const unicas = Array.from(new Set(usadas)).sort();
  const dir = new URL('public/son/voz/', raiz);
  assert.deepEqual(readdirSync(dir).sort(), unicas.map((c) => `${c}.mp3`).sort());
  for (const c of unicas) {
    assert.ok(textos[c.replace(/^en-punto-\d+$/, 'en-punto')], `Sin texto: ${c}`);
    assert.ok(statSync(new URL(`${c}.mp3`, dir)).size < 45 * 1024, `Pesa mucho: ${c}`);
  }
  const deTexto = Array.from(new Set(unicas.map((c) => c.replace(/^en-punto-\d+$/, 'en-punto'))));
  assert.deepEqual(Object.keys(textos).sort(), deTexto.sort());
});
