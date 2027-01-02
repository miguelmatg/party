import test from 'node:test';
import assert from 'node:assert/strict';
import { caducada, delTurno, elegirJuegos, limpiarNombre, limpiarPersonaje, nueva, reducir, vezDe, vistaPara, MAX_IMAGEN, type Accion } from '../src/partida/reglas.ts';
import type { Partida } from '../src/partida/tipos.ts';
import { enPunto as deEnPunto, segundos } from '../src/juegos/en-punto-reglas.ts';

/* Aquí se prueba el motor: sin las nulas del juego de verdad. */
const enPunto = { ...deEnPunto, nula: undefined, texto: (ms: number) => `${segundos(ms)} segundos` };

const azar = () => 0.3;
const catalogo = ['en-punto'];
const personaje = { tipo: 'hecho', nombre: 'Reina' } as const;

/* Una partida que se va cambiando, con el juego «En punto» y reto 10. */
function mesa() {
  const m = {
    p: nueva() as Partida,
    hacer(a: Accion): Partida { m.p = reducir(m.p, { azar, catalogo, juego: enPunto, ...a }); return m.p; },
    de(de: string, msg: unknown): Partida { return m.hacer({ t: 'movil', de, m: msg }); },
    entra(id: string, nombre = id): Partida { return m.de(id, { t: 'entrar', nombre, personaje }); },
    yo: (id: string) => m.p.jugadores.find((j) => j.id === id)!,
    /** De la sala a la prueba del primer juego. */
    empezar() { m.toca('empezar'); m.hacer({ t: 'preparar', reto: 10 }); },
    /** «Empezar» o «Seguir» con lo que se está viendo. */
    toca(t: 'empezar' | 'seguir', de?: string): void { const p: Partida = m.p; m.de(de ?? p.master!, { t, fase: p.fase, n: p.n }); },
    /** De la prueba al juego. */
    aJugar() { for (const j of m.p.jugadores) if (j.conectado && !j.espera) m.de(j.id, { t: 'listo', si: true }); m.hacer({ t: 'finCuenta', id: `t${m.p.n}` }); },
    juega(id: string, ms: number | null): Partida { return m.de(id, { t: 'jugada', n: m.p.n, jugada: ms }); },
  };
  return m;
}
const tres = () => { const m = mesa(); ['a', 'b', 'c'].forEach((id) => m.entra(id)); return m; };

test('entrar: el primero manda, el nombre se recorta y no caben más de 12', () => {
  const m = mesa();
  m.entra('a', '  Ana   María de todos los santos ');
  assert.equal(m.p.master, 'a');
  assert.equal(m.yo('a').nombre, 'Ana María de t');
  for (let i = 0; i < 20; i++) m.entra(`j${i}`);
  assert.equal(m.p.jugadores.length, 12);
});

test('lo que llega de la red se comprueba', () => {
  assert.equal(limpiarNombre(7), '');
  assert.equal(limpiarNombre('   '), '');
  assert.equal(limpiarPersonaje({ tipo: 'hecho', nombre: '../x' }), null);
  const rasgos = { piel: 1, colorPelo: 2, colorRopa: 3, ojos: 'a', nariz: 'a', boca: 'a', barba: 'a', pelo: 'a', gorro: 'a', ropa: 'a', extra: 'a' };
  const img = 'data:image/webp;base64,AAAA';
  assert.deepEqual(limpiarPersonaje({ tipo: 'propio', rasgos: { ...rasgos, sobra: 1 }, quieto: img, salto: img, mas: 1 }), { tipo: 'propio', rasgos, quieto: img, salto: img });
  assert.equal(limpiarPersonaje({ tipo: 'propio', rasgos, quieto: 'https://x.es/a.png', salto: img }), null);
  assert.equal(limpiarPersonaje({ tipo: 'propio', rasgos, quieto: 'data:image/svg+xml;base64,AAAA', salto: img }), null);
  assert.equal(limpiarPersonaje({ tipo: 'propio', rasgos, quieto: img, salto: img + 'A'.repeat(MAX_IMAGEN) }), null);
  const m = tres();
  const antes = m.p;
  for (const x of [null, 3, 'hola', {}, { t: 'entrar' }, { t: 'listo', si: true }, { t: 'largo', largo: 7 }, { t: 'echar', id: 'zz' }]) m.de('a', x);
  m.de('z', { t: 'entrar', nombre: 'Z', personaje: { tipo: 'otro' } });
  assert.equal(m.p, antes);
});

test('solo el máster elige, echa, pone ayudas y empieza', () => {
  const m = tres();
  const antes = m.p;
  for (const msg of [{ t: 'largo', largo: 5 }, { t: 'echar', id: 'a' }, { t: 'ayudas', id: 'b', si: true }, { t: 'empezar', fase: 'sala', n: 0 }]) m.de('b', msg);
  assert.equal(m.p, antes);
  m.de('a', { t: 'largo', largo: 5 });
  m.de('a', { t: 'ayudas', id: 'b', si: true });
  m.de('a', { t: 'echar', id: 'c' });
  assert.equal(m.p.largo, 5);
  assert.equal(m.yo('b').ayudas, true);
  assert.deepEqual(m.p.jugadores.map((j) => j.id), ['a', 'b']);
  m.empezar();
  assert.equal(m.p.fase, 'prueba');
  assert.equal(m.p.juegos.length, 5);
});

test('volver: conserva sitio, personaje y puntos', () => {
  const m = tres();
  m.empezar(); m.aJugar();
  m.juega('a', 10000); m.juega('b', 9000); m.juega('c', 8000);
  m.hacer({ t: 'desconectar', id: 'b' });
  m.de('b', { t: 'entrar', nombre: 'Otro', personaje: { tipo: 'hecho', nombre: 'Mago' } });
  assert.equal(m.p.jugadores[1]!.id, 'b');
  assert.equal(m.yo('b').nombre, 'b');
  assert.equal(m.yo('b').puntos, 7);
  assert.equal(m.yo('b').conectado, true);
});

test('el máster no pierde el mando al desconectarse un momento', () => {
  const m = tres();
  m.hacer({ t: 'desconectar', id: 'a' });
  assert.equal(m.p.master, 'a');
  m.hacer({ t: 'conectar', id: 'a' });
  m.hacer({ t: 'relevo' });
  assert.equal(m.p.master, 'a');
});

test('si no vuelve, el relevo pasa el mando al siguiente conectado y no lo recupera', () => {
  const m = tres();
  m.hacer({ t: 'desconectar', id: 'b' });
  m.hacer({ t: 'desconectar', id: 'a' });
  m.hacer({ t: 'relevo' });
  assert.equal(m.p.master, 'c');
  m.hacer({ t: 'conectar', id: 'a' });
  assert.equal(m.p.master, 'c');
});

test('si no queda nadie, el mando pasa después a quien vuelva', () => {
  const m = tres();
  for (const id of ['b', 'c', 'a']) m.hacer({ t: 'desconectar', id });
  assert.equal(m.p.master, 'a');
  m.hacer({ t: 'conectar', id: 'c' });
  m.hacer({ t: 'relevo' });
  assert.equal(m.p.master, 'c');
});

test('un segundo toque en «Empezar» no se salta la prueba', () => {
  const m = tres();
  const toque = { t: 'empezar', fase: 'sala', n: 0 };
  m.de('a', toque);
  m.hacer({ t: 'preparar', reto: 10 });
  const antes = m.p;
  m.de('a', toque);
  m.de('a', { t: 'empezar' });
  assert.equal(m.p, antes);
  m.de('a', { t: 'empezar', fase: 'prueba', n: 0 });
  assert.equal(m.p.fase, 'cuenta');
});

test('un segundo toque en «Seguir» no se salta el podio', () => {
  const m = tres();
  m.empezar();
  for (let n = 0; n < 3; n++) {
    if (n) m.hacer({ t: 'preparar', reto: 10 });
    m.aJugar();
    ['a', 'b', 'c'].forEach((id) => m.juega(id, 10000));
    if (n < 2) m.toca('seguir');
  }
  const toque = { t: 'seguir', fase: 'resultado', n: 2 };
  m.de('a', toque);
  assert.equal(m.p.fase, 'final');
  const antes = m.p;
  m.de('a', toque);
  assert.equal(m.p, antes);
});

test('al pasar a jugar, el turno lleva el id que da la pantalla y llega al móvil', () => {
  const m = tres();
  m.empezar(); m.aJugar();
  assert.equal(m.p.turno!.id, 't0');
  assert.equal(vistaPara(m.p, 'b').turno!.id, 't0');
});

test('la partida guardada caduca a las 6 horas', () => {
  const hora = 60 * 60 * 1000;
  assert.equal(caducada(0, 6 * hora), false);
  assert.equal(caducada(0, 6 * hora + 1), true);
  assert.equal(caducada(undefined, 0), true);
});

test('tras recargar la pantalla, «todos listos» espera a que vuelvan los que estaban', () => {
  const m = tres();
  m.hacer({ t: 'desconectar', id: 'c' });
  m.empezar();
  m.hacer({ t: 'recargada' });
  assert.deepEqual(m.p.esperando, ['a', 'b']);
  /* Otra recarga antes de que vuelvan no los olvida. */
  m.hacer({ t: 'recargada' });
  assert.deepEqual(m.p.esperando, ['a', 'b']);
  m.entra('a');
  m.de('a', { t: 'listo', si: true });
  assert.equal(m.p.fase, 'prueba');
  assert.ok(!('esperando' in vistaPara(m.p, 'a')));
  m.entra('b');
  assert.equal(m.p.esperando, undefined);
  m.de('b', { t: 'listo', si: true });
  assert.equal(m.p.fase, 'cuenta');
});

test('tras recargar la pantalla, pasado el plazo ya no se espera a nadie', () => {
  const m = tres();
  m.empezar();
  m.hacer({ t: 'recargada' });
  m.entra('a');
  m.de('a', { t: 'listo', si: true });
  assert.equal(m.p.fase, 'prueba');
  m.hacer({ t: 'yaNoEsperar' });
  assert.equal(m.p.fase, 'cuenta');
});

test('listos: se puede deshacer y empieza cuando lo están todos', () => {
  const m = tres();
  m.empezar();
  m.de('a', { t: 'listo', si: true });
  m.de('b', { t: 'listo', si: true });
  m.de('b', { t: 'listo', si: false });
  m.de('c', { t: 'listo', si: true });
  assert.equal(m.p.fase, 'prueba');
  m.de('b', { t: 'listo', si: true });
  assert.equal(m.p.fase, 'cuenta');
});

test('empezar ya: solo el máster', () => {
  const m = tres();
  m.empezar();
  m.toca('empezar', 'b');
  assert.equal(m.p.fase, 'prueba');
  m.toca('empezar', 'a');
  assert.equal(m.p.fase, 'cuenta');
});

test('una desconexión desbloquea la prueba y el juego', () => {
  const m = tres();
  m.empezar();
  m.de('a', { t: 'listo', si: true });
  m.de('b', { t: 'listo', si: true });
  m.hacer({ t: 'desconectar', id: 'c' });
  assert.equal(m.p.fase, 'cuenta');
  m.hacer({ t: 'finCuenta', id: 'x' });
  m.juega('a', 10000);
  m.hacer({ t: 'desconectar', id: 'b' });
  assert.equal(m.p.fase, 'resultado');
  assert.deepEqual(m.p.resultados.map((r) => [r.id, r.puntos]), [['a', 10], ['b', 0], ['c', 0]]);
});

test('empates: mismos puntos y se salta el puesto siguiente', () => {
  const m = tres();
  m.empezar(); m.aJugar();
  m.juega('a', 9980); m.juega('b', 10020); m.juega('c', 11000);
  assert.deepEqual(m.p.resultados.map((r) => [r.id, r.puesto, r.puntos]), [['a', 1, 10], ['b', 1, 10], ['c', 3, 5]]);
  assert.equal(m.p.resultados[0]!.texto, '9,98 segundos');
});

test('puntos por puesto hasta el sexto y siguientes', () => {
  const m = mesa();
  const ids = ['a', 'b', 'c', 'd', 'e', 'f', 'g'];
  ids.forEach((id) => m.entra(id));
  m.empezar(); m.aJugar();
  ids.forEach((id, i) => m.juega(id, 10000 + i * 100));
  assert.deepEqual(m.p.resultados.map((r) => r.puntos), [10, 7, 5, 3, 2, 1, 1]);
});

test('con ayudas, dos puntos más si termina; quitadas para este juego, no', () => {
  const m = tres();
  for (const id of ['a', 'b', 'c']) m.de('a', { t: 'ayudas', id, si: true });
  m.empezar();
  m.de('b', { t: 'ayuda', si: false });
  assert.equal(m.yo('b').sinAyudaAhora, true);
  m.aJugar();
  m.juega('a', 10000); m.juega('b', 9000); m.juega('c', null);
  assert.deepEqual(m.p.resultados.map((r) => r.puntos), [12, 7, 0]);
  m.toca('seguir', 'a');
  assert.equal(m.yo('b').sinAyudaAhora, false);
  assert.equal(m.yo('b').ayudas, true);
});

test('jugadas: una por turno, válida y del turno actual', () => {
  const m = tres();
  m.empezar(); m.aJugar();
  const antes = m.p;
  m.de('a', { t: 'jugada', n: 1, jugada: 10000 });
  m.de('a', { t: 'jugada', n: 0, jugada: 'diez' });
  m.de('a', { t: 'jugada', n: 0, jugada: -4 });
  assert.equal(m.p, antes);
  m.juega('a', 12000);
  m.juega('a', 10000);
  assert.equal(m.yo('a').jugada, 12000);
});

test('tiempo agotado: quien no ha terminado se lleva 0', () => {
  const m = tres();
  m.empezar(); m.aJugar();
  m.juega('b', 10500);
  m.hacer({ t: 'tiempo', n: 5 });
  assert.equal(m.p.fase, 'juego');
  m.hacer({ t: 'tiempo', n: 0 });
  assert.equal(m.p.fase, 'resultado');
  assert.deepEqual(m.p.resultados.map((r) => [r.id, r.puntos, r.texto]), [['b', 10, '10,50 segundos'], ['a', 0, 'No ha terminado'], ['c', 0, 'No ha terminado']]);
});

test('sinTerminar: solo para quien manda null, no para quien se va o no manda nada', () => {
  const juego = { ...enPunto, sinTerminar: 'Le han explotado las tres' };
  const m = mesa();
  ['a', 'b', 'c', 'd'].forEach((id) => m.entra(id));
  m.empezar(); m.aJugar();
  m.hacer({ t: 'movil', de: 'a', m: { t: 'jugada', n: 0, jugada: null }, juego });
  m.hacer({ t: 'desconectar', id: 'b', juego });
  m.juega('c', 10000);
  m.hacer({ t: 'tiempo', n: 0, juego });
  assert.deepEqual(m.p.resultados.map((r) => [r.id, r.texto]), [
    ['c', '10,00 segundos'], ['a', 'Le han explotado las tres'], ['b', 'No ha terminado'], ['d', 'No ha terminado'],
  ]);
});

test('entrar a mitad: espera a la siguiente prueba y empieza con 0', () => {
  const m = tres();
  m.empezar(); m.aJugar();
  m.entra('d');
  assert.equal(m.yo('d').espera, true);
  m.juega('d', 10000);
  m.juega('a', 10000); m.juega('b', 10000); m.juega('c', 10000);
  assert.equal(m.p.fase, 'resultado');
  assert.equal(m.p.resultados.length, 3);
  m.toca('seguir', 'a');
  assert.equal(m.yo('d').espera, false);
  assert.equal(m.yo('d').puntos, 0);
});

test('entrar durante la prueba: juega ese turno', () => {
  const m = tres();
  m.empezar();
  m.entra('d');
  assert.equal(m.yo('d').espera, false);
});

test('la pantalla se recarga en el juego: vuelve a la prueba de ese juego', () => {
  const m = tres();
  m.empezar(); m.aJugar();
  m.juega('a', 10000);
  m.p = JSON.parse(JSON.stringify(m.p));
  m.hacer({ t: 'recargada' });
  assert.equal(m.p.fase, 'prueba');
  /* El reto ya se ha visto: la pantalla saca otro. */
  assert.equal(m.p.turno, null);
  m.hacer({ t: 'preparar', reto: 7 });
  assert.deepEqual(m.p.turno, { juego: 'en-punto', reto: 7, vez: 0 });
  assert.equal(m.p.master, 'a');
  assert.ok(m.p.jugadores.every((j) => !j.conectado && !j.listo && j.jugada === undefined));
});

test('la pantalla se recarga en la cuenta: el reto, que no se ha visto, se conserva', () => {
  const m = tres();
  m.empezar();
  m.toca('empezar');
  const turno = m.p.turno;
  m.hacer({ t: 'recargada' });
  assert.equal(m.p.fase, 'prueba');
  assert.deepEqual(m.p.turno, turno);
});

test('la recarga no cambia las otras fases', () => {
  const m = tres();
  m.empezar(); m.aJugar();
  ['a', 'b', 'c'].forEach((id) => m.juega(id, 10000));
  m.hacer({ t: 'recargada' });
  assert.equal(m.p.fase, 'resultado');
  assert.equal(m.p.resultados.length, 3);
});

test('final y otra partida: misma gente y puntos a cero', () => {
  const m = tres();
  m.empezar();
  for (let n = 0; n < 3; n++) {
    assert.equal(m.p.n, n);
    if (n) m.hacer({ t: 'preparar', reto: 10 });
    assert.equal(m.p.turno!.vez, n);
    m.aJugar();
    m.juega('a', 10000); m.juega('b', 11000); m.juega('c', 12000);
    m.toca('seguir', 'a');
  }
  assert.equal(m.p.fase, 'final');
  assert.equal(m.yo('a').puntos, 30);
  m.toca('seguir', 'a');
  assert.equal(m.p.fase, 'sala');
  assert.equal(m.p.jugadores.length, 3);
  assert.ok(m.p.jugadores.every((j) => j.puntos === 0));
  assert.equal(m.p.turno, null);
});

test('los juegos no se repiten hasta agotar el catálogo', () => {
  let s = 7;
  const r = () => (s = (s * 48271) % 2147483647) / 2147483647;
  const todos = ['a', 'b', 'c', 'd'];
  for (let i = 0; i < 50; i++) {
    const j = elegirJuegos(todos, 10, r);
    assert.equal(j.length, 10);
    assert.equal(new Set(j.slice(0, 4)).size, 4);
    assert.equal(new Set(j.slice(4, 8)).size, 4);
    j.forEach((x, k) => assert.notEqual(x, j[k - 1]));
  }
  assert.equal(vezDe({ ...nueva(), juegos: ['a', 'b', 'a'], n: 2 }), 1);
});

test('la vista del móvil no lleva las imágenes ni las jugadas', () => {
  const m = tres();
  m.empezar(); m.aJugar(); m.juega('a', 10000);
  const v = vistaPara(m.p, 'b');
  assert.equal(v.yo, 'b');
  assert.equal(v.total, 3);
  assert.ok(!JSON.stringify(v).includes('personaje'));
  assert.deepEqual(v.jugadores.map((j) => j.jugado), [true, false, false]);
  assert.ok(!('juegos' in v));
});

test('apagar juegos: solo el máster, en la sala, con ids del catálogo y sin quedarse sin ninguno', () => {
  const juegos = ['en-punto', 'mitad', 'mecha'];
  const m = tres();
  const pon = (de: string, id: string, si: boolean) => m.hacer({ t: 'movil', de, m: { t: 'juego', id, si }, catalogo: juegos });
  const antes = m.p;
  pon('b', 'mitad', false);
  pon('a', 'nada', false);
  pon('a', 'mitad', true);
  assert.equal(m.p, antes);
  pon('a', 'mitad', false);
  pon('a', 'mecha', false);
  pon('a', 'en-punto', false);
  assert.deepEqual(m.p.quitados, ['mitad', 'mecha']);
  assert.deepEqual(vistaPara(m.p, 'b').quitados, ['mitad', 'mecha']);
  pon('a', 'mecha', true);
  assert.deepEqual(m.p.quitados, ['mitad']);
  m.hacer({ t: 'movil', de: 'a', m: { t: 'empezar', fase: 'sala', n: 0 }, catalogo: juegos });
  assert.deepEqual([...new Set(m.p.juegos)].sort(), ['en-punto', 'mecha']);
  const jugando = m.p;
  pon('a', 'mecha', false);
  assert.equal(m.p, jugando);
});

test('con un solo juego encendido se repite, sube `vez` y se conserva para otra partida', () => {
  const m = tres();
  m.de('a', { t: 'largo', largo: 3 });
  m.hacer({ t: 'movil', de: 'a', m: { t: 'juego', id: 'mecha', si: false }, catalogo: ['en-punto', 'mecha'] });
  m.hacer({ t: 'movil', de: 'a', m: { t: 'empezar', fase: 'sala', n: 0 }, catalogo: ['en-punto', 'mecha'] });
  assert.deepEqual(m.p.juegos, ['en-punto', 'en-punto', 'en-punto']);
  for (let n = 0; n < 3; n++) {
    m.hacer({ t: 'preparar', reto: enPunto.reto(azar, vezDe(m.p)) });
    assert.equal(m.p.turno!.vez, n);
    m.aJugar();
    ['a', 'b', 'c'].forEach((id) => m.juega(id, 10000));
    m.toca('seguir');
  }
  m.toca('seguir');
  assert.equal(m.p.fase, 'sala');
  assert.deepEqual(m.p.quitados, ['mecha']);
});

test('una partida guardada sin `quitados` sigue valiendo', () => {
  const m = tres();
  delete (m.p as Partial<Partida>).quitados;
  m.hacer({ t: 'recargada' });
  assert.deepEqual(m.p.quitados, []);
});

test('salir: quita al jugador en cualquier fase, pasa el mando enseguida y la fase avanza', () => {
  const m = tres();
  m.empezar();
  m.de('b', { t: 'listo', si: true });
  m.de('c', { t: 'listo', si: true });
  m.de('a', { t: 'salir' });
  assert.deepEqual(m.p.jugadores.map((j) => j.id), ['b', 'c']);
  assert.equal(m.p.master, 'b');
  assert.equal(m.p.fase, 'cuenta');
  m.hacer({ t: 'finCuenta', id: 'x' });
  m.juega('b', 10000);
  m.de('c', { t: 'salir' });
  assert.equal(m.p.fase, 'resultado');
  assert.deepEqual(m.p.resultados.map((r) => r.id), ['b']);
  /* Vuelve a entrar como nuevo. */
  m.entra('c');
  assert.equal(m.yo('c').puntos, 0);
  assert.equal(m.yo('c').espera, true);
});

test('salir: si no queda nadie, vuelve a la sala', () => {
  const m = tres();
  m.empezar(); m.aJugar();
  for (const id of ['a', 'b', 'c']) m.de(id, { t: 'salir' });
  assert.equal(m.p.fase, 'sala');
  assert.equal(m.p.master, null);
  assert.deepEqual([m.p.jugadores, m.p.juegos, m.p.turno], [[], [], null]);
});

test('terminar: solo el máster, fuera de la sala y con lo que está viendo', () => {
  const m = tres();
  const antes = m.p;
  m.de('a', { t: 'terminar', fase: 'sala', n: 0 });
  assert.equal(m.p, antes);
  m.empezar(); m.aJugar();
  ['a', 'b', 'c'].forEach((id) => m.juega(id, 10000));
  m.toca('seguir');
  const jugando = m.p;
  m.de('b', { t: 'terminar', fase: 'prueba', n: 1 });
  m.de('a', { t: 'terminar', fase: 'resultado', n: 0 });
  m.de('a', { t: 'terminar', fase: 'prueba', n: 0 });
  assert.equal(m.p, jugando);
  m.de('a', { t: 'terminar', fase: 'prueba', n: 1 });
  assert.equal(m.p.fase, 'sala');
  assert.deepEqual(m.p.jugadores.map((j) => [j.id, j.puntos]), [['a', 0], ['b', 0], ['c', 0]]);
});

test('una jugada de otro turno no vale, aunque coincida `n`', () => {
  const m = tres();
  m.empezar(); m.aJugar();
  const antes = m.p;
  m.de('a', { t: 'jugada', n: 0, id: 'otro', jugada: 10000 });
  assert.equal(m.p, antes);
  m.de('a', { t: 'jugada', n: 0, id: 't0', jugada: 10000 });
  assert.equal(m.yo('a').jugada, 10000);
});

test('en pleno juego, si solo quedan conectados los que esperan, el juego acaba', () => {
  const m = tres();
  m.empezar(); m.aJugar();
  m.entra('d');
  m.juega('a', 10000);
  for (const id of ['a', 'b']) m.hacer({ t: 'desconectar', id });
  assert.equal(m.p.fase, 'juego');
  m.de('c', { t: 'salir' });
  assert.equal(m.p.fase, 'resultado');
  assert.deepEqual(m.p.resultados.map((r) => [r.id, r.puntos]), [['a', 10], ['b', 0]]);
});

/* Garabatos: uno dibuja y los demás aciertan. */
const dibuja = { ...enPunto, conProtagonista: true, textoProtagonista: (si: boolean) => (si ? 'Dibujaba' : 'Nadie lo ha acertado') };
function dibujando(ids = ['a', 'b', 'c']) {
  const m = mesa();
  const hacer = m.hacer;
  m.hacer = (a) => hacer({ juego: dibuja, ...a });
  ids.forEach((id) => m.entra(id));
  m.empezar();
  return m;
}

test('protagonista: se elige al preparar, no manda jugada y recibe la mejor', () => {
  const m = dibujando();
  assert.equal(m.p.turno!.protagonista, 'a');
  m.aJugar();
  m.juega('a', 10000);
  assert.equal(m.yo('a').jugada, undefined);
  m.juega('b', 13000);
  m.juega('c', 10100);
  assert.equal(m.p.fase, 'resultado');
  assert.deepEqual(m.p.resultados.map((r) => [r.id, r.puesto, r.puntos]), [['c', 1, 10], ['a', 1, 10], ['b', 2, 7]]);
  assert.equal(m.p.resultados[1]!.texto, 'Dibujaba');
});

test('protagonista: sin ninguna jugada, no puntúa; si se ha ido del todo, los demás igual', () => {
  const m = dibujando();
  m.aJugar(); m.juega('b', null); m.juega('c', null);
  assert.deepEqual(m.p.resultados.find((r) => r.id === 'a'), { id: 'a', puesto: 1, puntos: 0, texto: 'Nadie lo ha acertado' });
  const n = dibujando();
  n.aJugar(); n.de('a', { t: 'salir' }); n.juega('b', 10000); n.juega('c', 12000);
  assert.deepEqual(n.p.resultados.map((r) => [r.id, r.puntos]), [['b', 10], ['c', 7]]);
});

test('protagonista: va rotando, y quien se va en la prueba deja el sitio a otro', () => {
  const m = dibujando();
  m.de('a', { t: 'largo', largo: 5 });
  m.aJugar(); m.juega('b', null); m.juega('c', null);
  m.toca('seguir'); m.hacer({ t: 'preparar', reto: 10 });
  assert.equal(m.p.turno!.protagonista, 'b');
  m.hacer({ t: 'desconectar', id: 'b' });
  assert.equal(m.p.turno!.protagonista, 'c');
  /* Una partida guardada sin la cuenta también vale. */
  delete m.p.protagonismos;
  m.hacer({ t: 'desconectar', id: 'c' });
  assert.equal(m.p.turno!.protagonista, 'a');
  assert.ok(!('protagonismos' in vistaPara(m.p, 'a')));
});

test('protagonista: tras recargar la pantalla en la prueba, se le espera', () => {
  const m = dibujando();
  m.hacer({ t: 'recargada' });
  m.hacer({ t: 'conectar', id: 'b' });
  assert.equal(m.p.turno!.protagonista, 'a');
  m.hacer({ t: 'yaNoEsperar' });
  assert.equal(m.p.turno!.protagonista, 'b');
});

test('protagonista: si no queda nadie que adivine, se acaba ya', () => {
  const m = dibujando(['a']);
  m.aJugar();
  assert.equal(m.p.fase, 'resultado');
  assert.equal(m.yo('a').puntos, 0);
});

test('mínimo de jugadores: no sale con menos, salvo que no quede otro', () => {
  const juegos = (n: number, ids: string[]) => {
    const m = mesa();
    for (let i = 0; i < n; i++) m.entra(`j${i}`);
    m.hacer({ t: 'movil', de: 'j0', m: { t: 'empezar', fase: 'sala', n: 0 }, catalogo: ids, minimos: { garabatos: 3 } });
    return m.p.juegos;
  };
  assert.ok(!juegos(2, ['en-punto', 'garabatos']).includes('garabatos'));
  assert.ok(juegos(3, ['en-punto', 'garabatos']).includes('garabatos'));
  assert.deepEqual(juegos(2, ['garabatos']), ['garabatos', 'garabatos', 'garabatos']);
});

test('en vivo: solo de quien juega este turno', () => {
  const m = dibujando();
  assert.equal(delTurno(m.p, 'a', undefined), false);
  m.aJugar();
  assert.equal(delTurno(m.p, 'a', 't0'), true);
  assert.equal(delTurno(m.p, 'a', 'otro'), false);
  assert.equal(delTurno(m.p, 'z', 't0'), false);
  const antes = m.p;
  assert.equal(m.de('a', { t: 'vivo', id: 't0', d: 1 }), antes);
});

test('protagonista: si se va en pleno juego y no vuelve, se puntúa con lo que haya', () => {
  for (const irse of [(m: ReturnType<typeof mesa>) => m.hacer({ t: 'desconectar', id: 'a' }), (m: ReturnType<typeof mesa>) => m.de('a', { t: 'salir' })]) {
    const m = dibujando();
    m.aJugar();
    m.juega('b', 10000);
    const antes = m.p;
    assert.equal(m.hacer({ t: 'sinProtagonista', n: 0 }), antes);
    irse(m);
    assert.equal(m.p.fase, 'juego');
    m.hacer({ t: 'sinProtagonista', n: 0 });
    assert.equal(m.p.fase, 'resultado');
    assert.equal(m.yo('b').puntos, 10);
  }
});

/* Pasarse no puntúa. */
const sinPasarse = { ...enPunto, nula: (ms: number, reto: number) => ms > reto * 1000 };

test('jugada nula: 0 puntos, detrás de quienes puntúan, con su texto y sin perder la jugada', () => {
  const m = tres();
  const hacer = m.hacer;
  m.hacer = (a) => hacer({ juego: sinPasarse, ...a });
  m.de('a', { t: 'ayudas', id: 'b', si: true });
  m.empezar(); m.aJugar();
  m.juega('a', 9000); m.juega('b', 10001); m.juega('c', null);
  assert.deepEqual(m.p.resultados.map((r) => [r.id, r.puesto, r.puntos]), [['a', 1, 10], ['b', 2, 0], ['c', 2, 0]]);
  assert.equal(m.p.resultados[1]!.texto, enPunto.texto(10001));
  assert.equal(m.yo('b').jugada, 10001);
});

test('solo el primero: la primera jugada buena acaba el juego', () => {
  const m = dibujando(['a', 'b', 'c', 'd']);
  const hacer = m.hacer;
  const juego = { ...dibuja, ...sinPasarse, soloElPrimero: true, sinTerminar: 'Sin acertar', textoProtagonista: (si: boolean, reto: number) => `${si} ${reto}` };
  m.hacer = (a) => hacer({ ...a, juego } as Accion);
  m.aJugar();
  assert.equal(m.p.turno!.protagonista, 'b');
  m.juega('a', 12000);
  assert.equal(m.p.fase, 'juego', 'una nula no lo acaba');
  m.juega('c', 9000);
  assert.equal(m.p.fase, 'resultado');
  assert.deepEqual(m.p.resultados.map((r) => [r.id, r.puntos, r.texto]), [
    ['c', 10, enPunto.texto(9000)], ['b', 10, 'true 10'], ['a', 0, enPunto.texto(12000)], ['d', 0, 'Sin acertar'],
  ]);
});

/* Inventado: gana quien dice un número que nadie más ha dicho; el menor de ellos, primero. */
const raros = {
  ...enPunto, revelaTodosMs: 5000,
  nota: () => { throw new Error('con conjunta no se usa'); },
  conjunta: (jugadas: { id: string; jugada: number }[]) => {
    const salida: Record<string, { nota: number | null; texto: string }> = {};
    for (const x of jugadas) {
      const solo = jugadas.filter((y) => y.jugada === x.jugada).length === 1;
      salida[x.id] = { nota: solo ? x.jugada : null, texto: solo ? `Solo: ${x.jugada}` : `Repetido: ${x.jugada}` };
    }
    return salida;
  },
};
const raros4 = (juego: object = raros) => {
  const m = mesa();
  const hacer = m.hacer;
  m.hacer = (a) => hacer({ ...a, juego } as Accion);
  ['a', 'b', 'c', 'd'].forEach((id) => m.entra(id));
  m.de('a', { t: 'ayudas', id: 'b', si: true });
  m.de('a', { t: 'ayudas', id: 'c', si: true });
  m.empezar(); m.aJugar();
  return m;
};

test('conjunta: una sola llamada con las jugadas válidas, y con su nota y su texto', () => {
  let llamadas = 0;
  const m = raros4({ ...raros, conjunta: (j: { id: string; jugada: number }[]) => { llamadas++; assert.deepEqual(j.map((x) => x.id), ['a', 'b', 'c']); return raros.conjunta(j); } });
  m.juega('a', 7000); m.juega('b', 3000); m.juega('c', 7000); m.juega('d', null);
  assert.equal(llamadas, 1);
  assert.deepEqual(m.p.resultados.map((r) => [r.id, r.puesto, r.puntos, r.texto]), [
    ['b', 1, 12, 'Solo: 3000'], ['a', 2, 0, 'Repetido: 7000'], ['c', 2, 0, 'Repetido: 7000'], ['d', 2, 0, 'No ha terminado'],
  ]);
  assert.equal(m.yo('b').puntos, 12);
  assert.equal(m.yo('c').puntos, 0, 'sin puntuar no hay ni ayuda');
});

test('conjunta: el revelado guarda las jugadas, no deja seguir y aguanta que alguien salga', () => {
  const m = raros4();
  m.juega('a', 1); m.juega('b', 2); m.juega('c', 3); m.juega('d', 4);
  assert.equal(m.p.turno!.revela, 5000);
  m.toca('seguir');
  assert.equal(m.p.fase, 'resultado');
  m.de('d', { t: 'salir' });
  assert.deepEqual(m.p.turno!.conjuntas!.map((x) => x.id), ['a', 'b', 'c', 'd']);
  m.hacer({ t: 'revelado', n: 0 });
  assert.equal(m.p.turno!.revela, undefined);
});

test('conjunta: sin ninguna jugada no hay revelado, y al recargar se va a los resultados', () => {
  const m = raros4();
  ['a', 'b', 'c', 'd'].forEach((id) => m.juega(id, null));
  assert.equal(m.p.fase, 'resultado');
  assert.equal(m.p.turno!.revela, undefined);
  const otra = raros4();
  ['a', 'b', 'c', 'd'].forEach((id) => otra.juega(id, 5));
  otra.p = JSON.parse(JSON.stringify(otra.p));
  otra.hacer({ t: 'recargada' });
  assert.equal(otra.p.fase, 'resultado');
  assert.equal(otra.p.turno!.revela, undefined);
  assert.equal(otra.p.resultados.length, 4);
});
