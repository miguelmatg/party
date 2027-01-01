/* Partidas de Tablero al azar con las reglas de verdad: `node tests/simular-tablero.ts [partidas]`. */
import assert from 'node:assert/strict';
import { nueva, reducir, type Accion } from '../src/partida/reglas.ts';
import type { Partida } from '../src/partida/tipos.ts';
import { DUELOS } from '../src/juegos/catalogo.ts';
import { completo } from '../src/tablero/reglas.ts';
import { enPunto } from '../src/juegos/en-punto-reglas.ts';

const PARTIDAS = Number(process.argv[2]) || 500;
const TOPE_RONDAS = 300;
const SEGUNDOS = { turno: 9, batalla: 45, juego: 60 };
const catalogo = ['en-punto', 'mitad', 'rebano', 'mecha', 'eco', 'calcado', 'garabatos'];
const minimos = { garabatos: 3 };
const personaje = { tipo: 'hecho', nombre: 'Reina' } as const;

let s = 12345;
const azar = () => (s = (s * 48271) % 2147483647) / 2147483647;

function partida(jugadores: number, copas: number) {
  let p: Partida = nueva();
  /* En los duelos, gana un equipo al azar. */
  const duelo = { ...enPunto, revelado: () => 1, resolver: () => ({ gana: azar() < 0.5 ? 0 as const : 1 as const, textos: {} }) };
  const hacer = (a: Accion) => (p = reducir(p, {
    azar, catalogo, minimos, duelos: DUELOS, juego: DUELOS.some((d) => d.id === p.turno?.juego) ? duelo : enPunto, ...a,
  } as Accion));
  const de = (id: string, m: unknown) => hacer({ t: 'movil', de: id, m });
  const ids = Array.from({ length: jugadores }, (_, i) => `j${i}`);
  for (const id of ids) de(id, { t: 'entrar', nombre: id, personaje });
  de('j0', { t: 'modo', modo: 'tablero' });
  de('j0', { t: 'copas', copas });
  de('j0', { t: 'empezar', fase: 'sala', n: 0 });
  const cuenta = { turnos: 0, batallas: 0, duelos: 0, juegos: 0, bingos: 0, rondas: 0 };
  let cantado = p.tab!.bingo;
  while (p.fase !== 'final') {
    const antes = p;
    const t = p.tab!;
    assert.ok(t.ronda <= TOPE_RONDAS, 'partida sin fin');
    if (p.fase === 'tirada') {
      cuenta.turnos++;
      de(t.orden[t.turnoDe]!, { t: 'tirar', tirada: t.tirada });
    } else if (p.fase === 'mueve') hacer({ t: 'finMueve', tirada: t.tirada });
    else if (p.fase === 'prueba') {
      if (t.batalla) cuenta.batallas++;
      else cuenta.juegos++;
      if (DUELOS.some((d) => d.id === p.juegos[p.n])) {
        assert.ok(t.batalla, 'un duelo fuera de una batalla');
        cuenta.duelos++;
      }
      hacer({ t: 'preparar', reto: 10 });
      if (t.batalla) for (const j of p.jugadores) if (j.espera) de(j.id, { t: 'voto', equipo: azar() < 0.5 ? 0 : 1, tirada: t.tirada });
      de('j0', { t: 'empezar', fase: 'prueba', n: p.n });
      hacer({ t: 'finCuenta', id: 'x' });
      for (const j of p.jugadores) if (!j.espera) de(j.id, { t: 'jugada', n: p.n, jugada: 8000 + Math.floor(azar() * 4000) });
    } else {
      const b = p.tab!.batalla;
      if (p.turno?.revela) hacer({ t: 'revelado', n: p.n });
      if (p.fase === 'resultado' && b && b.equipos[0].length === 1 && b.equipos[1].length === 2 && !DUELOS.some((d) => d.id === p.turno!.juego)) {
        solos++;
        if (b.gana === 0) ganados++;
      }
      de('j0', { t: 'seguir', fase: p.fase, n: p.n });
    }
    assert.notEqual(p, antes, `atascada en ${p.fase}`);
    /* Cada uno marca lo suyo y canta en cuanto puede. */
    if (p.fase === 'tirada' || p.fase === 'mueve') {
      for (const id of ids) {
        const c = p.tab!.fichas[id]!.carton;
        for (const n of c.numeros) if (p.tab!.cantados.includes(n) && !c.marcados.includes(n)) de(id, { t: 'marcar', numero: n });
        if (completo(p.tab!.fichas[id]!.carton)) de(id, { t: 'bingo' });
        if (p.tab!.bingo !== cantado && p.tab!.bingo?.tirada !== cantado?.tirada) cuenta.bingos++;
        cantado = p.tab!.bingo;
      }
    }
    for (const j of p.jugadores) assert.ok(j.puntos >= 0, 'monedas negativas');
    assert.notEqual(p.tab!.copa, 0, 'copa en la Salida');
  }
  assert.equal(ids.filter((id) => p.tab!.fichas[id]!.copas >= copas).length, 1, 'gana uno');
  cuenta.rondas = p.tab!.ronda;
  return cuenta;
}

/* En 1 contra 2, cuántas veces gana quien va solo. */
let solos = 0, ganados = 0;
console.log('jug copas | rondas media/máx | turnos | batallas | de ellas duelos | minijuegos | bingos | minutos media/máx');
for (const jugadores of [2, 4, 6, 8]) {
  for (const copas of [1, 2, 3]) {
    const todas = Array.from({ length: PARTIDAS }, () => partida(jugadores, copas));
    const media = (f: (c: (typeof todas)[number]) => number) => todas.reduce((a, c) => a + f(c), 0) / todas.length;
    const max = (f: (c: (typeof todas)[number]) => number) => Math.max(...todas.map(f));
    const minutos = (c: (typeof todas)[number]) => (c.turnos * SEGUNDOS.turno + c.batallas * SEGUNDOS.batalla + c.juegos * SEGUNDOS.juego) / 60;
    console.log([
      `${jugadores}   ${copas}    `, `${media((c) => c.rondas).toFixed(1)} / ${max((c) => c.rondas)}`, media((c) => c.turnos).toFixed(0),
      media((c) => c.batallas).toFixed(1), media((c) => c.duelos).toFixed(1), media((c) => c.juegos).toFixed(1), media((c) => c.bingos).toFixed(1),
      `${media(minutos).toFixed(0)} / ${max(minutos).toFixed(0)}`,
    ].join(' | '));
  }
}
console.log(`1 contra 2: quien va solo gana el ${Math.round((100 * ganados) / solos)} % de ${solos}`);
