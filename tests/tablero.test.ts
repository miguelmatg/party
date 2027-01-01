import test from 'node:test';
import assert from 'node:assert/strict';
import { clasificar, jugadasDuelo, nueva, reducir, vistaPara, type Accion } from '../src/partida/reglas.ts';
import type { Partida } from '../src/partida/tipos.ts';
import { PUEBLO } from '../src/tablero/pueblo.ts';
import type { Paso, Sorpresa } from '../src/tablero/tipos.ts';
import { SORPRESAS } from '../src/tablero/reglas.ts';
import { DUELOS } from '../src/juegos/catalogo.ts';
import { enPunto as deEnPunto, segundos } from '../src/juegos/en-punto-reglas.ts';

/* Aquí se prueba el motor: sin las nulas del juego de verdad. */
const enPunto = {
  ...deEnPunto, nula: undefined, texto: (ms: number) => `${segundos(ms)} segundos`,
  valida: (j: unknown): j is number => typeof j === 'number' && j > 0,
};

const personaje = { tipo: 'hecho', nombre: 'Reina' } as const;
const catalogo = ['en-punto', 'mitad', 'mecha', 'garabatos'];
const minimos = { garabatos: 3 };

/* Azar repetible; `cola` fija los siguientes valores. */
function dado(semilla = 5) {
  let s = semilla;
  const cola: number[] = [];
  const azar = () => (cola.length ? cola.shift()! : (s = (s * 48271) % 2147483647) / 2147483647);
  return { azar, cola };
}
const cara = (d: number) => (d - 1) / 6 + 0.01;

function mesa(ids = ['a', 'b', 'c'], copas = 1) {
  const { azar, cola } = dado();
  const m = {
    p: nueva() as Partida, cola,
    /** Lo que llega además con cada acción. */
    extra: {} as Partial<Accion>,
    hacer(a: Accion): Partida { m.p = reducir(m.p, { azar, catalogo, minimos, juego: enPunto, ...m.extra, ...a } as Accion); return m.p; },
    de(de: string, msg: unknown) { return m.hacer({ t: 'movil', de, m: msg }); },
    entra(id: string) { return m.de(id, { t: 'entrar', nombre: id, personaje }); },
    get t() { return m.p.tab!; },
    yo: (id: string) => m.p.jugadores.find((j) => j.id === id)!,
    ficha: (id: string) => m.t.fichas[id]!,
    turno: () => m.t.orden[m.t.turnoDe]!,
    /** Sin dados: desde la 8, para caer en una vacía. */
    tira(a?: number, b = 1) { if (!a) { m.ficha(m.turno()).casilla = 8; a = 1; } cola.unshift(cara(a), cara(b)); return m.de(m.turno(), { t: 'tirar', tirada: m.t.tirada }); },
    fin() { return m.hacer({ t: 'finMueve', tirada: m.t.tirada }); },
    /** Quien tiene el turno cae en `casilla` (tirando un 2). `luego`: el azar que viene después. */
    cae(casilla: number, ...luego: number[]) {
      m.ficha(m.turno()).casilla = (casilla + 28) % 30;
      cola.push(cara(1), cara(1), ...luego);
      return m.de(m.turno(), { t: 'tirar', tirada: m.t.tirada });
    },
    pasos: <T extends Paso['t']>(t: T) => m.t.pasos.filter((x): x is Extract<Paso, { t: T }> => x.t === t),
    /** Prueba → juego, con el reto puesto. */
    aJugar() {
      m.hacer({ t: 'preparar', reto: 10 });
      for (const j of m.p.jugadores) if (j.conectado && !j.espera) m.de(j.id, { t: 'listo', si: true });
      m.hacer({ t: 'finCuenta', id: `t${m.p.n}` });
    },
    juega(id: string, ms: number | null) { return m.de(id, { t: 'jugada', n: m.p.n, jugada: ms }); },
    seguir() { return m.de(m.p.master!, { t: 'seguir', fase: m.p.fase, n: m.p.n }); },
    /** La pantalla se recarga y vuelven todos. */
    recargar() {
      const antes = m.p.jugadores.filter((j) => j.conectado).map((j) => j.id);
      m.p = JSON.parse(JSON.stringify(m.p));
      m.hacer({ t: 'recargada' });
      return () => antes.forEach((id) => m.hacer({ t: 'conectar', id }));
    },
  };
  ids.forEach((id) => m.entra(id));
  m.de(ids[0]!, { t: 'modo', modo: 'tablero' });
  if (copas > 1) m.de(ids[0]!, { t: 'copas', copas });
  m.de(ids[0]!, { t: 'empezar', fase: 'sala', n: 0 });
  /* Sin copa a mano salvo que la prueba la ponga, y en un orden conocido. */
  m.t.copa = 20;
  m.t.orden = ids.slice();
  return m;
}

/* La batalla en la que cae quien tiene el turno. `formato`: azar que elige cuál. */
function batalla(ids: string[], formato = 0) {
  const m = mesa(ids);
  m.cae(2, formato);
  return m;
}
const equipos = (m: ReturnType<typeof mesa>) => m.t.batalla!.equipos;
const dentro = (m: ReturnType<typeof mesa>) => equipos(m)[0].concat(equipos(m)[1]);
const fuera = (m: ReturnType<typeof mesa>) => m.p.jugadores.map((j) => j.id).filter((id) => !dentro(m).includes(id));

test('modo y copas: solo el máster en la sala; al empezar, 10 monedas, números y cartones', () => {
  const m = mesa(['a', 'b', 'c', 'd'], 3);
  assert.equal(m.p.fase, 'tirada');
  assert.equal(m.t.meta, 3);
  assert.deepEqual(m.p.jugadores.map((j) => j.puntos), [10, 10, 10, 10]);
  assert.equal(m.t.numeros[0], 0);
  for (let n = 1; n <= 10; n++) assert.ok([2, 3].includes(m.t.numeros.filter((x) => x === n).length));
  for (const id of ['a', 'd']) assert.equal(new Set(m.ficha(id).carton.numeros).size, 4);
  assert.equal(mesa(['a']).ficha('a').carton.numeros.length, 3);
  assert.equal(mesa(['a', 'b', 'c', 'd', 'e', 'f']).ficha('a').carton.numeros.length, 6);
  const antes = m.p;
  assert.equal(m.de('a', { t: 'copas', copas: 1 }), antes);
  assert.deepEqual(vistaPara(m.p, 'b').tab, m.t);
});

test('tirar: solo quien tiene el turno, con la tirada que se ve', () => {
  const m = mesa();
  const antes = m.p;
  m.de('b', { t: 'tirar', tirada: 0 });
  m.de('a', { t: 'tirar', tirada: 7 });
  m.hacer({ t: 'tirarSolo', tirada: 3 });
  m.hacer({ t: 'finMueve', tirada: 0 });
  assert.equal(m.p, antes);
  m.tira(2, 3);
  assert.equal(m.p.fase, 'mueve');
  assert.deepEqual(m.t.pasos[0], { t: 'dados', a: 2, b: 3 });
  assert.equal(antes.tab!.fichas.a!.casilla, 0, 'la partida anterior no se toca');
  const moviendo = m.p;
  m.de('a', { t: 'tirar', tirada: 0 });
  m.de('a', { t: 'tirar', tirada: 1 });
  m.hacer({ t: 'finMueve', tirada: 0 });
  assert.equal(m.p, moviendo);
});

test('Salida y copa en la misma tirada: primero se cobra y con eso se compra', () => {
  const m = mesa(['a', 'b'], 2);
  m.ficha('a').casilla = 28;
  m.t.copa = 1;
  m.yo('a').puntos = 20;
  m.tira(2, 2);
  assert.equal(m.ficha('a').copas, 1);
  assert.equal(m.ficha('a').casilla, 2);
  assert.deepEqual(m.t.pasos.map((x) => x.t).slice(0, 9), ['dados', 'anda', 'monedas', 'anda', 'monedas', 'copa', 'mudanza', 'anda', 'cae']);
  assert.ok((m.t.copa - 1 + 30) % 30 >= 6 && m.t.copa !== 0);
  assert.deepEqual(m.pasos('anda').map((x) => x.n), [2, 1, 1]);
});

test('sin 30 monedas no se compra; una copa por tirada', () => {
  const m = mesa(['a', 'b'], 3);
  m.t.copa = 1;
  m.yo('a').puntos = 29;
  m.tira();
  assert.equal(m.ficha('a').copas, 0);
  const n = mesa(['a', 'b'], 3);
  n.t.copa = 1;
  n.yo('a').puntos = 100;
  /* La copa nueva cae dentro del mismo movimiento (a 6 por delante). */
  n.cola.push(cara(6), cara(6), 0);
  n.de('a', { t: 'tirar', tirada: 0 });
  assert.equal(n.t.copa, 7);
  assert.equal(n.ficha('a').copas, 1);
});

test('comprar la última copa corta el movimiento y pasa a final', () => {
  const m = mesa();
  m.t.copa = 2;
  m.yo('a').puntos = 30;
  m.tira(6, 6);
  assert.equal(m.ficha('a').casilla, 2);
  assert.equal(m.pasos('cae').length, 0);
  assert.equal(m.t.batalla, null);
  assert.equal(m.p.fase, 'mueve');
  m.fin();
  assert.equal(m.p.fase, 'final');
  assert.deepEqual(clasificar(m.p).map((x) => [x.id, x.puesto]), [['a', 1], ['b', 2], ['c', 2]]);
  assert.deepEqual(clasificar(vistaPara(m.p, 'b')), clasificar(m.p));
});

test('las monedas no bajan de 0', () => {
  const m = mesa();
  m.yo('a').puntos = 2;
  m.cae(3);
  assert.equal(m.yo('a').puntos, 0);
  assert.deepEqual(m.pasos('monedas'), [{ t: 'monedas', id: 'a', n: -2, total: 0 }]);
});

test('avanza y retrocede: 3 casillas, sin encadenar; hacia atrás ni Salida ni copa', () => {
  const m = mesa();
  m.cae(5);
  assert.equal(m.ficha('a').casilla, 8);
  assert.equal(m.yo('a').puntos, 15);
  assert.deepEqual(m.t.ultimo, [...new Set([m.t.numeros[5]!, m.t.numeros[8]!])]);
  const antes = [PUEBLO[8]!.tipo, PUEBLO[1]!.tipo] as const;
  try {
    PUEBLO[8]!.tipo = 'avanza';
    const n = mesa();
    n.cae(5);
    assert.equal(n.ficha('a').casilla, 8);
    PUEBLO[1]!.tipo = 'retrocede';
    const r = mesa();
    r.t.copa = 29;
    r.yo('a').puntos = 40;
    r.cae(1);
    assert.equal(r.ficha('a').casilla, 28);
    /* Solo lo de pasar hacia delante por la Salida (y desde la 29, la copa no se toca hacia atrás). */
    assert.equal(r.ficha('a').copas, 0);
    assert.equal(r.yo('a').puntos, 40 + 10 + 5);
    assert.deepEqual(r.pasos('anda').map((x) => x.n), [1, 1, -3]);
  } finally {
    PUEBLO[8]!.tipo = antes[0];
    PUEBLO[1]!.tipo = antes[1];
  }
});

test('cada sorpresa', () => {
  const con = (cual: Sorpresa, prepara: (m: ReturnType<typeof mesa>) => void = () => {}) => {
    const m = mesa();
    prepara(m);
    m.cae(9, (SORPRESAS.indexOf(cual) + 0.5) / 4);
    assert.equal(m.pasos('sorpresa')[0]!.cual, cual);
    return m;
  };
  const robar = con('robar', (m) => { m.yo('c').puntos = 50; });
  assert.deepEqual(robar.p.jugadores.map((j) => j.puntos), [15, 10, 45]);
  assert.equal(robar.pasos('sorpresa')[0]!.otro, 'c');
  const poco = con('robar', (m) => { m.yo('b').puntos = 2; m.yo('c').puntos = 0; });
  assert.deepEqual(poco.p.jugadores.map((j) => j.puntos), [12, 0, 0]);
  assert.deepEqual(con('lluvia').p.jugadores.map((j) => j.puntos), [13, 13, 13]);
  const copa = con('copa');
  assert.notEqual(copa.t.copa, 20);
  assert.ok((copa.t.copa - 9 + 30) % 30 >= 6 && copa.t.copa !== 0);
  const cambio = con('cambio', (m) => { m.ficha('b').casilla = 17; m.ficha('c').casilla = 17; });
  assert.equal(cambio.ficha('a').casilla, 17);
  assert.equal(cambio.pasos('cambio')[0]!.a, 'a');
  assert.equal(cambio.ficha(cambio.pasos('cambio')[0]!.b).casilla, 9);
  assert.equal(cambio.t.batalla, null);
});

test('batalla: según los conectados', () => {
  assert.equal(batalla(['a']).t.batalla, null);
  for (const [n, validos] of [[2, ['1-1']], [3, ['1-1', '1-2']], [4, ['1-1', '1-2', '1-3', '2-2']], [6, ['1-1', '1-2', '1-3', '2-2']]] as const) {
    const ids = ['a', 'b', 'c', 'd', 'e', 'f'].slice(0, n);
    const vistos = new Set<string>();
    for (let i = 0; i < 4; i++) {
      const m = batalla(ids, i / 4);
      vistos.add(equipos(m).map((e) => e.length).join('-'));
      assert.ok(dentro(m).includes('a'));
      assert.equal(new Set(dentro(m)).size, dentro(m).length);
      m.fin();
      assert.equal(m.p.fase, 'prueba');
      assert.deepEqual(m.p.jugadores.filter((j) => j.espera).map((j) => j.id), fuera(m));
      assert.notEqual(m.p.juegos[m.p.n], 'garabatos');
    }
    assert.deepEqual([...vistos].sort(), validos);
  }
  /* Los desconectados no cuentan. */
  const m = mesa(['a', 'b']);
  m.hacer({ t: 'desconectar', id: 'b' });
  m.cae(2);
  assert.equal(m.t.batalla, null);
});

test('batalla: gana el mejor puesto medio, con premio al voto', () => {
  const m = batalla(['a', 'b', 'c', 'd'], 0.9);
  m.fin();
  const [x, y] = equipos(m);
  m.aJugar();
  /* Uno de cada equipo: puestos 1 y 4 contra 2 y 3 (medias iguales): gana quien tiene al mejor. */
  m.juega(x[0]!, 10000); m.juega(y[0]!, 10100); m.juega(y[1]!, 10200); m.juega(x[1]!, 10300);
  assert.equal(m.p.fase, 'resultado');
  assert.equal(m.t.batalla!.gana, 0);
  for (const id of x) assert.equal(m.yo(id).puntos, 20);
  for (const id of y) assert.equal(m.yo(id).puntos, 5);
  assert.deepEqual(m.p.resultados.map((r) => r.puntos), [10, -5, -5, 10]);
  m.seguir();
  assert.equal(m.p.fase, 'tirada');
  assert.equal(m.turno(), 'b');
  assert.equal(m.t.batalla, null);
  assert.ok(m.p.jugadores.every((j) => !j.espera));
});

test('batalla 1 contra 2: si el que va solo queda segundo, decide la nota contra la media de la pareja', () => {
  /* La nota es la distancia a 10 s: la pareja hace 100 y 500, de media 300. */
  for (const [suya, gana] of [[10200, true], [10300, true], [10400, false]] as const) {
    const m = batalla(['a', 'b', 'c'], 0.9);
    m.fin();
    const [[solo], [x, y]] = equipos(m) as [[string], [string, string]];
    m.aJugar();
    m.juega(solo, suya); m.juega(x, 10100); m.juega(y, 10500);
    assert.equal(m.t.batalla!.gana, gana ? 0 : 1, String(suya));
  }
});

test('batalla: empate total y nadie termina, sin premios', () => {
  for (const jugada of [10000, null]) {
    const m = batalla(['a', 'b', 'c']);
    m.fin();
    m.de(fuera(m)[0]!, { t: 'voto', equipo: 0, tirada: m.t.tirada });
    m.aJugar();
    for (const id of dentro(m)) m.juega(id, jugada);
    assert.equal(m.t.batalla!.gana, null);
    assert.deepEqual(m.p.jugadores.map((j) => j.puntos), [10, 10, 10]);
  }
});

test('voto: solo en la prueba, se puede cambiar, y no de un participante', () => {
  const m = batalla(['a', 'b', 'c', 'd'], 0);
  const [v, w] = fuera(m) as [string, string];
  m.de(v, { t: 'voto', equipo: 1, tirada: m.t.tirada });
  assert.deepEqual(m.t.batalla!.votos, {}, 'aún no está la prueba');
  m.fin();
  m.de(v, { t: 'voto', equipo: 1, tirada: m.t.tirada - 1 });
  m.de(v, { t: 'voto', equipo: 2, tirada: m.t.tirada });
  m.de(dentro(m)[0]!, { t: 'voto', equipo: 1, tirada: m.t.tirada });
  assert.deepEqual(m.t.batalla!.votos, {});
  m.de(v, { t: 'voto', equipo: 1, tirada: m.t.tirada });
  m.de(v, { t: 'voto', equipo: 0, tirada: m.t.tirada });
  assert.deepEqual(m.t.batalla!.votos, { [v]: 0 }, 'se puede cambiar');
  m.de(v, { t: 'voto', equipo: 1, tirada: m.t.tirada });
  m.aJugar();
  const antes = m.p;
  m.de(w, { t: 'voto', equipo: 0, tirada: m.t.tirada });
  assert.equal(m.p, antes);
  m.juega(equipos(m)[1][0]!, 10000);
  m.juega(equipos(m)[0][0]!, 12000);
  assert.equal(m.yo(v).puntos, 12);
  assert.equal(m.yo(w).puntos, 10);
});

test('batalla: un participante se va o se desconecta, en cada fase', () => {
  const llegar = (fase: string) => {
    const m = batalla(['a', 'b', 'c', 'd'], 0);
    if (fase === 'mueve') return m;
    m.fin();
    m.hacer({ t: 'preparar', reto: 10 });
    if (fase === 'prueba') return m;
    m.de('a', { t: 'empezar', fase: 'prueba', n: m.p.n });
    if (fase === 'cuenta') return m;
    m.hacer({ t: 'finCuenta', id: 'x' });
    if (fase === 'juego') return m;
    for (const id of dentro(m)) m.juega(id, 10000);
    return m;
  };
  for (const fase of ['mueve', 'prueba', 'cuenta', 'juego', 'resultado']) {
    for (const como of ['salir', 'desconectar', 'los dos']) {
      const m = llegar(fase);
      const quien = como === 'los dos' ? dentro(m) : [dentro(m).find((id) => id !== 'a')!];
      for (const id of quien) como === 'desconectar' || como === 'los dos' ? m.hacer({ t: 'desconectar', id }) : m.de(id, { t: 'salir' });
      /* Lo que quede, hasta llegar otra vez a tirar. */
      for (let i = 0; i < 8 && m.p.fase !== 'tirada'; i++) {
        if (m.p.fase === 'mueve') m.fin();
        else if (m.p.fase === 'prueba') m.aJugar();
        else if (m.p.fase === 'cuenta') m.hacer({ t: 'finCuenta', id: 'x' });
        else if (m.p.fase === 'juego') { for (const id of dentro(m)) m.juega(id, 10000); m.hacer({ t: 'tiempo', n: m.p.n }); } else m.de(m.p.jugadores.find((j) => j.conectado)!.id, { t: 'seguir', fase: 'resultado', n: m.p.n });
        m.hacer({ t: 'relevo' });
      }
      assert.equal(m.p.fase, 'tirada', `${fase}, ${como}`);
      assert.equal(m.t.batalla, null);
      assert.ok(m.turno(), `${fase}, ${como}`);
    }
  }
  /* Si se va el único de su equipo, no hay batalla. */
  const m = llegar('prueba');
  m.de(equipos(m)[1][0]!, { t: 'salir' });
  assert.equal(m.p.fase, 'tirada');
});

test('tirarSolo: tira quien está; a quien no está se le salta', () => {
  const m = mesa();
  m.cola.push(cara(1), cara(3));
  m.hacer({ t: 'tirarSolo', tirada: 0 });
  assert.equal(m.p.fase, 'mueve');
  m.fin();
  m.hacer({ t: 'desconectar', id: 'b' });
  m.hacer({ t: 'tirarSolo', tirada: 1 });
  assert.equal(m.turno(), 'c');
  assert.equal(m.t.tirada, 2);
  const antes = m.p;
  m.hacer({ t: 'tirarSolo', tirada: 1 });
  m.de('c', { t: 'tirar', tirada: 1 });
  assert.equal(m.p, antes, 'los mensajes viejos no valen');
  m.hacer({ t: 'desconectar', id: 'c' });
  m.hacer({ t: 'tirarSolo', tirada: 2 });
  assert.equal(m.p.fase, 'prueba', 'era el último: fin de ronda');
  const solo = mesa(['a']);
  solo.hacer({ t: 'desconectar', id: 'a' });
  const quieto = solo.p;
  solo.hacer({ t: 'tirarSolo', tirada: 0 });
  assert.equal(solo.p, quieto, 'sin nadie, se espera');
});

test('quien tiene el turno se va: en medio, el último, el único y en mueve', () => {
  const m = mesa();
  m.de('a', { t: 'salir' });
  assert.equal(m.turno(), 'b');
  assert.equal(m.t.tirada, 1);
  m.tira(); m.fin();
  m.de('c', { t: 'salir' });
  assert.equal(m.p.fase, 'prueba', 'era el último');
  m.de('b', { t: 'salir' });
  assert.equal(m.p.fase, 'sala');
  assert.equal(m.p.tab, null);
  for (const quien of ['a', 'b', 'c']) {
    const n = mesa();
    for (const id of ['a', 'b', 'c']) {
      if (id === quien) break;
      n.tira(); n.fin();
    }
    n.tira();
    n.de(quien, { t: 'salir' });
    assert.equal(n.p.fase, 'mueve');
    n.fin();
    if (quien === 'c') assert.equal(n.p.fase, 'prueba');
    else assert.equal(n.turno(), quien === 'a' ? 'b' : 'c');
  }
  /* Se va alguien que ya ha tirado: no se salta a nadie. */
  const o = mesa();
  o.tira(); o.fin();
  o.de('a', { t: 'salir' });
  assert.equal(o.turno(), 'b');
});

test('entrar a mitad: Salida, 10 monedas, tira el último', () => {
  const m = mesa();
  m.tira(); m.fin();
  m.entra('d');
  assert.deepEqual([m.ficha('d').casilla, m.yo('d').puntos, m.yo('d').espera, m.t.orden.at(-1)], [0, 10, false, 'd']);
  const n = batalla(['a', 'b']);
  n.fin();
  n.entra('d');
  assert.equal(n.yo('d').espera, true);
  n.de('d', { t: 'voto', equipo: 0, tirada: n.t.tirada });
  assert.deepEqual(n.t.batalla!.votos, { d: 0 });
});

test('fin de ronda: monedas por puesto, orden siguiente y juegos sin repetir', () => {
  const m = mesa();
  const salidos: string[] = [];
  for (let ronda = 1; ronda <= 8; ronda++) {
    for (let i = 0; i < 3; i++) {
      m.tira(); m.fin();
    }
    assert.equal(m.p.fase, 'prueba');
    assert.ok(m.p.jugadores.every((j) => !j.espera));
    salidos.push(m.p.juegos[m.p.n]!);
    m.aJugar();
    const antes = m.p.jugadores.map((j) => j.puntos);
    m.juega('c', 10000); m.juega('a', 11000); m.juega('b', 12000);
    assert.deepEqual(m.p.jugadores.map((j, i) => j.puntos - antes[i]!), [7, 5, 10]);
    m.seguir();
    assert.equal(m.p.fase, 'tirada');
    assert.deepEqual(m.t.orden, ['c', 'a', 'b']);
    assert.equal(m.t.ronda, ronda + 1);
    assert.equal(m.t.turnoDe, 0);
  }
  /* Con tres entran los cuatro: de cuatro en cuatro, sin repetir. */
  assert.equal(new Set(salidos.slice(0, 4)).size, 4);
  assert.equal(new Set(salidos.slice(4)).size, 4);
  salidos.forEach((x, i) => assert.notEqual(x, salidos[i - 1]));
});

/* Cartón a falta de que salga el número de la casilla 2, y los demás sin posibilidad. */
function aPunto(m: ReturnType<typeof mesa>, ...ids: string[]) {
  m.t.numeros = m.t.numeros.map((_, c) => (c === 0 ? 0 : c === 2 ? 7 : 1));
  for (const j of m.p.jugadores) m.ficha(j.id).carton = { numeros: ids.includes(j.id) ? [7] : [8, 9], marcados: [] };
}

test('bingo: se marca solo en todos los cartones que lo tienen', () => {
  const m = mesa();
  aPunto(m);
  m.ficha('b').carton.numeros = [7, 9];
  m.ficha('c').carton.numeros = [7, 8];
  m.cae(2, 0);
  assert.deepEqual(m.p.jugadores.map((j) => m.ficha(j.id).carton.marcados), [[], [7], [7]]);
  assert.equal(m.t.bingo, null);
});

test('bingo: quien llega tarde no tiene marcado lo que salió antes', () => {
  const m = mesa();
  aPunto(m);
  m.cae(2, 0);
  m.entra('d');
  m.ficha('d').carton = { numeros: [1, 7], marcados: [] };
  m.t.numeros = m.t.numeros.map((_, c) => (c ? 1 : 0));
  m.fin(); m.aJugar();
  for (const j of m.p.jugadores) if (!j.espera) m.juega(j.id, 10000);
  if (m.p.fase === 'resultado') m.seguir();
  assert.equal(m.p.fase, 'tirada');
  m.tira();
  assert.deepEqual(m.ficha('d').carton.marcados, [1]);
});

test('bingo: se cobra en el primer finMueve, a todos a la vez, y el segundo sigue', () => {
  const m = mesa();
  aPunto(m, 'b', 'c');
  m.cae(2);
  const antes = m.p.jugadores.map((j) => j.puntos);
  m.fin();
  assert.equal(m.p.fase, 'mueve');
  assert.deepEqual(m.t.pasos, []);
  assert.deepEqual(m.t.bingo, { ids: ['b', 'c'], tirada: m.t.tirada });
  assert.deepEqual(m.p.jugadores.map((j, i) => j.puntos - antes[i]!), [0, 10, 10]);
  assert.deepEqual(m.t.ultimo, []);
  assert.ok(m.p.jugadores.every((j) => !m.ficha(j.id).carton.marcados.length && m.ficha(j.id).carton.numeros.length === 3));
  /* Recargar durante el anuncio no paga otra vez ni lo deja colgado. */
  const vuelven = m.recargar(); vuelven();
  assert.equal(m.p.fase, 'mueve');
  assert.deepEqual(m.t.bingo!.ids, ['b', 'c']);
  m.fin();
  /* La casilla 2 es de batalla: va después del anuncio. */
  assert.equal(m.p.fase, 'prueba');
  assert.deepEqual(m.p.jugadores.map((j, i) => j.puntos - antes[i]!), [0, 10, 10]);
});

test('bingo: quien acaba de ganar la partida no deja cantar', () => {
  const m = mesa();
  aPunto(m, 'b');
  m.t.copa = 2;
  m.yo('a').puntos = 30;
  m.cae(2);
  m.fin();
  assert.equal(m.p.fase, 'final');
  assert.equal(m.t.bingo, null);
});

test('bingo: una partida guardada con el de antes se abre sin él', () => {
  const m = mesa();
  m.tira();
  (m.t as any).bingo = { id: 'a', tirada: m.t.tirada };
  (m.ficha('a').carton as any).bloqueado = true;
  m.recargar()();
  assert.equal(m.t.bingo, null);
  m.fin();
  assert.equal(m.p.fase, 'tirada');
});

test('terminar y otra partida: a la sala, sin tablero, con el mismo modo', () => {
  const m = mesa(['a', 'b'], 2);
  m.tira();
  m.de('a', { t: 'terminar', fase: 'mueve', n: 0 });
  assert.deepEqual([m.p.fase, m.p.tab, m.p.modo, m.p.copas], ['sala', null, 'tablero', 2]);
  assert.ok(m.p.jugadores.every((j) => j.puntos === 0));
});

test('la pantalla se recarga en cada fase', () => {
  const m = mesa(['a', 'b', 'c', 'd']);
  let volver = m.recargar(); volver();
  assert.equal(m.p.fase, 'tirada');
  m.cae(2, 0);
  volver = m.recargar();
  assert.deepEqual([m.p.fase, m.t.pasos], ['mueve', []]);
  /* La pantalla sigue antes de que vuelva nadie: la batalla espera. */
  m.fin();
  assert.equal(m.p.fase, 'prueba');
  assert.ok(m.t.batalla);
  volver();
  m.aJugar();
  volver = m.recargar(); volver();
  assert.deepEqual([m.p.fase, m.p.turno], ['prueba', null]);
  assert.ok(m.t.batalla);
  assert.equal(m.p.jugadores.filter((j) => j.espera).length, 2);
  m.aJugar();
  for (const id of dentro(m)) m.juega(id, 10000);
  volver = m.recargar(); volver();
  assert.equal(m.p.fase, 'resultado');
  m.seguir();
  assert.equal(m.p.fase, 'tirada');
});

test('una partida guardada sin los campos nuevos se abre como Party', () => {
  let p = nueva();
  p = reducir(p, { t: 'movil', de: 'a', m: { t: 'entrar', nombre: 'a', personaje } });
  const { modo: _, copas: __, tab: ___, ...vieja } = p;
  const abierta = reducir(vieja as Partida, { t: 'recargada' });
  assert.deepEqual([abierta.modo, abierta.copas, abierta.tab], ['party', 1, null]);
});

test('clasificar en Party: por puntos, con empates', () => {
  const p = { ...nueva(), jugadores: [{ id: 'a', puntos: 5 }, { id: 'b', puntos: 9 }, { id: 'c', puntos: 5 }] as Partida['jugadores'] };
  assert.deepEqual(clasificar(p).map((x) => [x.id, x.puesto]), [['b', 1], ['a', 2], ['c', 2]]);
});

/* Un duelo de mentira: gana el equipo de la jugada más alta. */
const duelo = {
  ...enPunto,
  revelado: () => 3000,
  resolver: (l: ReturnType<typeof jugadasDuelo>) => ({
    gana: [...l].sort((a, b) => ((b.jugada as number) ?? 0) - ((a.jugada as number) ?? 0))[0]!.papel.equipo,
    textos: Object.fromEntries(l.map((j) => [j.id, `${j.jugada ?? '-'}`])) as Record<string, string>,
  }),
};

/* Una batalla de duelo ya en la prueba. */
function aDuelo(ids: string[], formato = 0, forzado = 'soga') {
  const m = mesa(ids);
  m.extra = { duelos: DUELOS, forzado, juego: duelo };
  m.cae(2, formato);
  m.fin();
  return m;
}

test('duelos: la mitad de las batallas, según el formato y sin repetir; nunca fuera de ellas', () => {
  const ids = ['a', 'b', 'c', 'd'];
  const juegoDe = (formato: number, mitad: number, salidos: string[] = []) => {
    const m = mesa(ids);
    m.extra = { duelos: DUELOS };
    m.cae(2, formato);
    m.p.juegos = salidos;
    m.cola.push(mitad);
    m.fin();
    return m.p.juegos.at(-1)!;
  };
  assert.ok(catalogo.includes(juegoDe(0, 0.6)));
  assert.ok(['penaltis', 'escondite', 'soga', 'vaqueros'].includes(juegoDe(0, 0.4)));
  assert.ok(['penaltis', 'escondite'].includes(juegoDe(0.3, 0.4)), '1 contra 2');
  assert.equal(juegoDe(0.9, 0.4), 'soga', '2 contra 2');
  assert.equal(juegoDe(0, 0.4, ['penaltis', 'en-punto', 'soga', 'vaqueros']), 'escondite');
  /* Forzado: sale ese, con un formato que le valga. */
  for (const d of DUELOS) for (const formato of [0, 0.4, 0.9]) {
    const m = aDuelo(ids, formato, d.id);
    assert.equal(m.p.juegos[m.p.n], d.id);
    assert.ok((d.formatos as string[]).includes(equipos(m).map((e) => e.length).join('v')));
  }
});

test('duelos: con equipos iguales, el 0 es el de quien cae; los papeles quedan fijos al jugar', () => {
  for (const formato of [0, 0.9]) for (let i = 0; i < 6; i++) {
    const m = mesa(['a', 'b', 'c', 'd']);
    m.extra = { duelos: DUELOS, forzado: 'soga' };
    m.cae(2, formato, i / 6, 0.9 - i / 8);
    assert.ok(equipos(m)[0].includes('a'));
  }
  const m = aDuelo(['a', 'b', 'c', 'd'], 0.9);
  assert.equal(m.p.turno, null);
  m.aJugar();
  const [x, y] = equipos(m);
  assert.deepEqual(m.p.turno!.papeles![y[1]!], { equipo: 1, indice: 1, tamanos: [2, 2] });
  m.de(x[0]!, { t: 'salir' });
  assert.deepEqual(m.p.turno!.papeles![x[1]!], { equipo: 0, indice: 1, tamanos: [2, 2] });
});

test('duelos: decide resolver, se revela antes de seguir y recargar no lo repite', () => {
  const m = aDuelo(['a', 'b', 'c']);
  const v = fuera(m)[0]!;
  m.de(v, { t: 'voto', equipo: 1, tirada: m.t.tirada });
  m.aJugar();
  const [[x], [y]] = equipos(m) as [[string], [string]];
  m.juega(x, 100); m.juega(y, 20000);
  assert.equal(m.t.batalla!.gana, 1);
  assert.deepEqual([m.yo(x).puntos, m.yo(y).puntos, m.yo(v).puntos], [5, 20, 12]);
  assert.deepEqual(m.p.resultados.map((r) => [r.id, r.puesto, r.puntos, r.texto]), [[y, 1, 10, '20000'], [x, 2, -5, '100']]);
  assert.equal(m.p.turno!.revela, 3000);
  const antes = m.p;
  m.seguir();
  m.hacer({ t: 'revelado', n: m.p.n + 1 });
  assert.equal(m.p, antes);
  const volver = m.recargar(); volver();
  assert.equal(m.p.turno!.revela, undefined);
  assert.equal(m.p.turno!.desenlace!.gana, 1);
  m.seguir();
  assert.equal(m.p.fase, 'tirada');

  const n = aDuelo(['a', 'b']);
  n.aJugar();
  const [u, w] = dentro(n) as [string, string];
  n.juega(u, 100); n.juega(w, null);
  assert.equal(n.p.turno!.revela, 3000);
  n.hacer({ t: 'revelado', n: n.p.n });
  n.seguir();
  assert.equal(n.p.fase, 'tirada');
});

test('duelos: si no manda nada nadie, en nada y sin revelado', () => {
  const m = aDuelo(['a', 'b', 'c']);
  m.de(fuera(m)[0]!, { t: 'voto', equipo: 0, tirada: m.t.tirada });
  m.aJugar();
  m.hacer({ t: 'tiempo', n: m.p.n });
  assert.equal(m.p.fase, 'resultado');
  assert.equal(m.t.batalla!.gana, null);
  assert.equal(m.p.turno!.revela, undefined);
  assert.deepEqual(m.p.jugadores.map((j) => j.puntos), [10, 10, 10]);
});
