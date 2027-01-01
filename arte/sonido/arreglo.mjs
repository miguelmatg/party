/* Del papel al sonido: melodía, bajo, acompañamiento y percusión sobre una pista. */
import { acordeon, bombo, caja, clarinete, glock, hz, marimba, metal, nota, palmas, pandereta, tuba } from './sintetizador.mjs';

const CLASES = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 10, 7] };
function acorde(nombre) {
  const [, raiz, clase] = /^([A-G][#b]?)(m|7|)$/.exec(nombre);
  const r = nota(`${raiz}2`) % 12;
  /* Bajo entre F2 (87 Hz) y E3; las voces, juntas alrededor del do central. */
  const bajo = 41 + ((r - 41 + 120) % 12);
  const quinta = bajo + 7 > 52 ? bajo - 5 : bajo + 7;
  const voces = CLASES[clase].slice(0, 3).map((i) => 55 + ((r + i - 55 + 120) % 12));
  return { bajo, quinta: quinta < 41 ? quinta + 12 : quinta, voces };
}

export const compases = (texto, pulsos) => texto.split('|').map((c, i) => {
  const notas = c.trim().split(/\s+/).map((x) => {
    const [n, d] = x.split(':');
    return { n, d: Number(d) };
  });
  const total = notas.reduce((s, x) => s + x.d, 0);
  if (Math.abs(total - pulsos) > 1e-9) throw new Error(`Compás ${i + 1} mide ${total} y no ${pulsos}: ${c.trim()}`);
  return notas;
});

/* Escribe una sección a partir del segundo t y devuelve dónde acaba. */
export function seccion(p, t, { acordes, melodia }, { pulsos, bpm, nombre, parte, estilo, fanfarria }) {
  const pulso = 60 / bpm, cifrado = acordes.split(' ');
  compases(melodia, pulsos).forEach((notas, c) => {
    const inicio = t + c * pulsos * pulso, par = cifrado[c].split('/').map(acorde);
    const en = (b) => inicio + b * pulso;
    const de = (b) => par[Math.min(par.length - 1, Math.floor((b / pulsos) * par.length))];
    let b = 0;
    for (const { n, d } of notas) {
      if (n !== 'r') {
        const f = hz(nota(n)), dur = d * pulso * (d < 1 ? 0.85 : 0.93);
        if (fanfarria) { p.pon(en(b), metal(f, dur), 0.24, 0.3); p.pon(en(b), metal(f / 2, dur), 0.14, 0.3); }
        else if (estilo === 'clarinete') p.pon(en(b), clarinete(f, dur), 0.2, 0.25);
        else if (estilo === 'marimba') { p.pon(en(b), marimba(f, dur), 0.3, 0.25); p.pon(en(b), clarinete(f / 2, dur), 0.07, 0.25); }
        else if (estilo === 'desnuda') p.pon(en(b), glock(f, dur), 0.2, 0.35);
        else p.pon(en(b), acordeon(f, dur), 0.22, 0.2);
        if (fanfarria || (parte === 'C' && !estilo) || estilo === 'fiesta' || (nombre === 'final' && parte === 'B')) p.pon(en(b), glock(f * 2, Math.min(dur, 0.25)), 0.05, 0.25);
      }
      b += d;
    }
    if (pulsos === 3) {
      p.pon(en(0), tuba(hz(c % 2 ? de(0).quinta : de(0).bajo), pulso * 0.9), 0.3, 0.05);
      if (estilo === 'desnuda') return;
      /* Con marimba, el acompañamiento va arpegiado; con clarinete, sin pandereta. */
      for (const k of [1, 2]) for (const [i, v] of de(k).voces.entries())
        p.pon(en(k + (estilo === 'marimba' ? i / 6 : 0)), acordeon(hz(v), pulso * (estilo === 'clarinete' ? 0.8 : 0.45)), 0.045, 0.2);
      if (estilo !== 'clarinete') {
        p.pon(en(1), pandereta(), 0.035);
        p.pon(en(2), pandereta(), 0.05);
      }
      if (estilo === 'fiesta' && c % 2) p.pon(en(2), palmas(), 0.08, 0.25);
      if (parte === 'C') p.pon(en(0), glock(hz(de(0).voces[0] + 24), 0.2), 0.04, 0.3);
    } else {
      for (let k = 0; k < pulsos; k++) {
        const a = de(k);
        p.pon(en(k), tuba(hz(k % 2 ? a.quinta : a.bajo), pulso * 0.6), 0.3, 0.05);
        for (const v of a.voces) p.pon(en(k + 0.5), acordeon(hz(v), pulso * 0.28), 0.05, 0.2);
        p.pon(en(k), bombo(), nombre === 'sala' ? 0.1 : 0.18, 0.05);
        if (nombre === 'sala') {
          p.pon(en(k + 0.5), caja(), 0.05);
          if (k % 2) { p.pon(en(k + 0.75), caja(), 0.035); }
        } else {
          p.pon(en(k + 0.5), caja(), 0.085);
          p.pon(en(k + 0.25), pandereta(), 0.04);
          p.pon(en(k + 0.75), pandereta(), 0.055);
          if (k % 2 && (nombre === 'final' || parte !== 'A')) p.pon(en(k), palmas(), 0.16, 0.25);
        }
      }
      /* Redoble que anuncia la parte siguiente. */
      if (c === 7) for (let k = 0; k < 4; k++) p.pon(en(pulsos - 1 + k / 4), caja(), 0.04 + k * 0.015);
    }
  });
  return t + cifrado.length * pulsos * pulso;
}
