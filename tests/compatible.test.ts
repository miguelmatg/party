/* Las teles de 2019 llevan Chromium 63 o Safari 12.0: Vite baja la sintaxis, pero no añade lo que falta. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const SRC = fileURLToPath(new URL('../src/', import.meta.url));
const archivos = (d: string): string[] => readdirSync(d).reduce<string[]>((todos, n) => {
  const r = join(d, n);
  return todos.concat(statSync(r).isDirectory() ? archivos(r) : r);
}, []);

const CODIGO: [string, RegExp][] = [
  ...['fromEntries', 'replaceAll', 'structuredClone', 'matchAll', 'allSettled', 'trimStart', 'trimEnd', 'globalThis', 'ResizeObserver']
    .map((n): [string, RegExp] => [n, new RegExp(`\\b${n}\\b`)]),
  ['.at()', /\.at\(/], ['.flat()', /\.flat\(/], ['.flatMap()', /\.flatMap\(/],
];
const CSS: [string, RegExp][] = [
  ...['inset', 'aspect-ratio', 'gap', 'row-gap', 'column-gap'].map((n): [string, RegExp] => [`${n}:`, new RegExp(`(^|[;{\\s])${n}\\s*:`, 'm')]),
  ...['clamp', 'min', 'max'].map((n): [string, RegExp] => [`${n}()`, new RegExp(`(?<![\\w-])${n}\\(`)]),
];

/* Lo que se usa con alternativa. */
const EXCEPCIONES: Record<string, string[]> = {
  /* global.ts lo pone donde falta, y se importa antes que nada. */
  'global.ts': ['globalThis'],
  'red/sala.js': ['globalThis'],
};

test('nada posterior a Chromium 63 / Safari 12.0 sin comprobar', () => {
  const mal: string[] = [];
  for (const ruta of archivos(SRC)) {
    if (!/\.(tsx?|js|css)$/.test(ruta) || ruta.endsWith('.d.ts')) continue;
    const nombre = relative(SRC, ruta).replace(/\\/g, '/');
    const texto = readFileSync(ruta, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1');
    for (const [que, patron] of ruta.endsWith('.css') ? CSS : CODIGO) {
      if (!patron.test(texto) || EXCEPCIONES[nombre]?.includes(que)) continue;
      if (que === 'ResizeObserver' && /'ResizeObserver' in window|typeof ResizeObserver/.test(texto)) continue;
      mal.push(`${nombre}: ${que}`);
    }
  }
  assert.deepEqual(mal, []);
});
