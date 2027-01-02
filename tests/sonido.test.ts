import test from 'node:test';
import assert from 'node:assert/strict';
import { alternar, apagado, efectivo, elegir, limpiar, pedido } from '../src/sonido/ajustes.ts';
import { habla, musicaDe, saltos, veces } from '../src/sonido/guion.ts';

test('el volumen que llega de fuera solo vale con niveles conocidos', () => {
  assert.deepEqual(pedido({ t: 'sonido', musica: 1, efectos: 0, voz: 2 }), { musica: 1, efectos: 0, voz: 2 });
  for (const m of [null, {}, { musica: 3, efectos: 0 }, { musica: '1', efectos: 0 }, { musica: 1 }]) assert.equal(pedido(m), null);
  assert.deepEqual(limpiar(null), { musica: 2, efectos: 2, voz: 1, mudo: false });
});

test('unos ajustes guardados sin voz la dejan «Con ayudas»', () => {
  assert.deepEqual(limpiar({ musica: 1, efectos: 0, mudo: true }), { musica: 1, efectos: 0, voz: 1, mudo: true });
  assert.equal(limpiar({ musica: 1, efectos: 0, voz: 0 }).voz, 0);
});

test('el botón de apagar todo también calla la voz y la recuerda', () => {
  const g = limpiar({ musica: 2, efectos: 2, voz: 2 });
  assert.equal(efectivo(alternar(g)).voz, 0);
  assert.equal(alternar(alternar(g)).voz, 2);
  assert.deepEqual(elegir(alternar(g), { musica: 1, efectos: 0, voz: 0 }), { musica: 1, efectos: 2, voz: 2, mudo: false });
});

test('el botón apaga todo y recuerda los niveles', () => {
  const g = limpiar({ musica: 1, efectos: 0 });
  const mudo = alternar(g);
  assert.deepEqual(efectivo(mudo), { musica: 0, efectos: 0, voz: 0 });
  assert.deepEqual(alternar(mudo), g);
  const nada = limpiar({ musica: 0, efectos: 0 });
  assert.equal(apagado(nada), true);
  assert.deepEqual(efectivo(alternar(nada)), { musica: 2, efectos: 2, voz: 1 });
});

test('con la pantalla muda, subir un canal no apaga el otro', () => {
  const mudo = limpiar({ musica: 1, efectos: 2, voz: 1, mudo: true });
  assert.deepEqual(elegir(mudo, { musica: 2, efectos: 0, voz: 0 }), { musica: 2, efectos: 2, voz: 1, mudo: false });
  assert.deepEqual(elegir(mudo, { musica: 0, efectos: 1, voz: 0 }), { musica: 1, efectos: 1, voz: 1, mudo: false });
  assert.deepEqual(elegir(limpiar(null), { musica: 2, efectos: 0, voz: 1 }), { musica: 2, efectos: 0, voz: 1, mudo: false });
});

test('la música cambia por fase y calla donde estorba', () => {
  assert.deepEqual(musicaDe('sala'), ['sala', false]);
  assert.deepEqual(musicaDe('mueve'), ['tablero', false]);
  assert.deepEqual(musicaDe('prueba', 'eco'), ['juego', true]);
  assert.deepEqual(musicaDe('cuenta', 'mitad'), [null, false]);
  assert.deepEqual(musicaDe('juego', 'mitad'), ['juego', false]);
  assert.deepEqual(musicaDe('juego', 'en-punto'), [null, false]);
  assert.deepEqual(musicaDe('juego', 'eco'), [null, false]);
  assert.deepEqual(musicaDe('final'), ['final', false]);
});

test('los pasos suben de tono y la Salida suena aparte', () => {
  const s = saltos(28, 4, 30);
  assert.deepEqual(s.map((x) => x.efecto), ['paso', 'salida', 'paso', 'paso']);
  assert.ok(s[3]!.tono > s[0]!.tono);
  const atras = saltos(2, -3, 30);
  assert.deepEqual(atras.map((x) => x.efecto), ['paso', 'paso', 'paso']);
  assert.ok(atras[2]!.tono < atras[0]!.tono);
  assert.equal(veces(-12), 5);
  assert.equal(veces(3), 3);
});

test('la voz habla según el ajuste y quién juega', () => {
  const j = (ayudas: boolean, conectado = true, espera = false) => ({ ayudas, conectado, espera });
  assert.equal(habla(0, [j(true)]), false);
  assert.equal(habla(2, []), true);
  assert.equal(habla(1, [j(false), j(true)]), true);
  assert.equal(habla(1, [j(false), j(true, false), j(true, true, true)]), false);
});
