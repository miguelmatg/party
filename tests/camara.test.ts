import test from 'node:test';
import assert from 'node:assert/strict';
import { cerca, entero } from '../src/tablero/camara.ts';
import { PUEBLO } from '../src/tablero/pueblo.ts';
import { resumir, veredicto } from '../src/prueba/fluidez.ts';

const PANTALLAS = [{ ancho: 1920, alto: 1080 }, { ancho: 1280, alto: 800 }, { ancho: 375, alto: 720 }];

test('el mapa entero cabe y queda centrado', () => {
  for (const p of PANTALLAS) {
    const e = entero({ ...p, mapa: 2880 });
    const ancho = e.escala * 2880, alto = (ancho * 9) / 16;
    assert.ok(ancho <= p.ancho + 0.01 && alto <= p.alto + 0.01);
    assert.ok(Math.abs(e.x * 2 + ancho - p.ancho) < 0.01 && Math.abs(e.y * 2 + alto - p.alto) < 0.01);
  }
});

test('de cerca no se ve el borde del mapa y la casilla queda en pantalla', () => {
  for (const p of PANTALLAS) for (const c of PUEBLO) {
    const e = cerca({ ...p, mapa: 2880 }, c.x, c.y);
    const ancho = e.escala * 2880, alto = (ancho * 9) / 16;
    assert.ok(e.x <= 0 && e.y <= 0 && e.x + ancho >= p.ancho - 0.01 && e.y + alto >= p.alto - 0.01);
    const x = e.x + c.x * ancho, y = e.y + c.y * alto;
    assert.ok(x > 0 && x < p.ancho && y > 0 && y < p.alto);
  }
});

test('el pueblo tiene 30 casillas con el reparto acordado', () => {
  const cuenta: Record<string, number> = {};
  for (const c of PUEBLO) cuenta[c.tipo] = (cuenta[c.tipo] ?? 0) + 1;
  assert.deepEqual(cuenta, { salida: 1, monedas: 9, batalla: 6, pierdes: 3, avanza: 3, retrocede: 3, sorpresa: 3, vacia: 2 });
});

test('la fluidez se resume en media, tirones y peor espera', () => {
  const bien = resumir(Array(60).fill(16.7));
  assert.deepEqual(bien, { media: 60, tirones: 0, peor: 17 });
  assert.equal(veredicto(bien), 'Va fluido');
  assert.equal(veredicto(resumir(Array(30).fill(33.3))), 'Va justo');
  assert.equal(veredicto(resumir(Array(15).fill(66))), 'Va lento');
  assert.deepEqual(resumir([]), { media: 0, tirones: 0, peor: 0 });
});
