/* Los efectos, sintetizados por capas. Cada uno: lista de [segundo, sonido, volumen]. */
import { acordeon, azar, barrido, bombo, caja, filtro, glock, hz, madera, marimba, metal, nota, palmas, pandereta, ruido, tuba } from './sintetizador.mjs';

const n = (inst, cuando, nombre, dur, g = 1) => [cuando, inst(hz(nota(nombre)), dur), g];
const serie = (inst, notas, paso, dur, g = 1, desde = 0) => notas.split(' ').map((x, i) => n(inst, desde + i * paso, x, dur, g));
const acorde = (inst, cuando, notas, dur, g = 1) => notas.split(' ').map((x) => n(inst, cuando, x, dur, g));
const golpe = (cuando, b, g = 1) => [cuando, b, g];

export const EFECTOS = {
  entra: () => [golpe(0, barrido(300, 750, 0.09), 0.5), ...serie(marimba, 'G5 C6', 0.09, 0.15, 0.8)],
  listo: () => [...serie(glock, 'E6 A6', 0.07, 0.15), n(marimba, 0, 'A5', 0.2, 0.7)],
  cuenta: () => [golpe(0, madera(880)), n(marimba, 0, 'C5', 0.15, 0.8)],
  ya: () => [...acorde(metal, 0, 'C5 E5 G5 C6', 0.4, 0.4), golpe(0, caja(), 0.7), golpe(0, pandereta(), 0.8)],
  dados: () => [
    ...[0, 0.05, 0.12, 0.17, 0.26, 0.31, 0.42, 0.55, 0.72].map((t, i) => golpe(t, madera(700 + 500 * (azar() + 1) / 2), 1 - i * 0.07)),
    golpe(0, ruido(0.5, { f: 900, q: 0.8, tau: 0.2 }), 0.25)],
  paso: () => [n(marimba, 0, 'C5', 0.1), golpe(0, madera(1046), 0.35)],
  gana: () => [n(glock, 0, 'B5', 0.06, 0.8), n(glock, 0.07, 'E6', 0.22), n(marimba, 0, 'B5', 0.06, 0.4)],
  pierde: () => [
    golpe(0, barrido(392, 330, 0.18, { armonicos: [[1, 1], [2, 0.4], [3, 0.25]] }), 0.5),
    golpe(0.2, barrido(311, 196, 0.38, { armonicos: [[1, 1], [2, 0.4], [3, 0.25]] }), 0.5)],
  salida: () => [golpe(0, ruido(0.35, { f: 1800, q: 0.6, tau: 0.3, ataque: 0.01 }), 0.25), golpe(0, barrido(260, 1040, 0.28), 0.35),
    ...serie(marimba, 'C5 E5 G5 C6', 0.08, 0.15, 0.8), ...acorde(metal, 0.34, 'E5 G5 C6', 0.3, 0.3)],
  copa: () => [...serie(glock, 'C6 E6 G6 C7', 0.09, 0.2, 0.7), ...serie(metal, 'G4 C5 E5', 0.11, 0.1, 0.35),
    ...acorde(metal, 0.36, 'C5 E5 G5 C6', 0.6, 0.35), golpe(0.36, palmas(), 0.6), golpe(0.36, pandereta()),
    ...serie(glock, 'G6 E7 C7', 0.12, 0.2, 0.35, 0.5)],
  mudanza: () => [golpe(0, ruido(0.45, { f: 700, q: 0.7, tau: 0.2, ataque: 0.012 }), 0.7), golpe(0, barrido(330, 880, 0.35), 0.25),
    ...serie(glock, 'A5 C#6 E6 A6', 0.11, 0.18, 0.7, 0.3)],
  /* Los clics se van frenando, como la rueda de la tómbola. */
  ruleta: () => [
    ...[0, 0.06, 0.12, 0.185, 0.255, 0.335, 0.425, 0.53, 0.655, 0.81, 1].map((t) => golpe(t, madera(1200), 0.7)),
    n(glock, 1, 'C6', 0.2, 0.6)],
  sorpresa: () => [...serie(glock, 'C6 D6 E6 F#6 G#6 A#6', 0.05, 0.12, 0.6), golpe(0, pandereta()), ...acorde(metal, 0.32, 'D5 F#5 B5', 0.25, 0.3)],
  cambio: () => [golpe(0, barrido(500, 1000, 0.18), 0.4), golpe(0.2, barrido(1000, 500, 0.18), 0.4),
    ...serie(marimba, 'C5 G5', 0.09, 0.1, 0.7), ...serie(marimba, 'G5 C5', 0.09, 0.1, 0.7, 0.2)],
  batalla: () => [golpe(0, bombo(), 0.9), golpe(0.14, bombo(), 0.9), golpe(0.28, bombo()), golpe(0.28, caja(), 0.8),
    ...acorde(metal, 0, 'D4 A4', 0.1, 0.5), ...acorde(metal, 0.28, 'D4 F4 A4 D5', 0.45, 0.4)],
  turno: () => [...serie(glock, 'G5 C6', 0.13, 0.25), ...serie(acordeon, 'E5 G5', 0.13, 0.14, 0.35)],
  numero: () => [n(glock, 0, 'A5', 0.15, 0.8), golpe(0, madera(880), 0.5)],
  bingo: () => [...serie(metal, 'G4 C5 E5 G5', 0.1, 0.09, 0.5), n(metal, 0.4, 'E5', 0.1, 0.5), ...acorde(metal, 0.53, 'C5 E5 G5 C6', 0.55, 0.35),
    golpe(0.53, palmas(), 0.7), golpe(0.65, palmas(), 0.5), golpe(0.53, pandereta())],
  hecho: () => [...serie(marimba, 'E5 B5', 0.08, 0.15), n(glock, 0.08, 'B6', 0.15, 0.25)],
  explota: () => [golpe(0, ruido(0.9, { tipo: 'pb', f: 2200, tau: 0.22 }), 1), golpe(0, barrido(220, 90, 0.6, { tau: 0.2 }), 0.8),
    golpe(0, caja(), 0.8), ...[0.18, 0.27, 0.4, 0.52].map((t) => golpe(t, ruido(0.05, { f: 3000, tau: 0.012 }), 0.4))],
  mecha: () => [golpe(0, ruido(0.55, { tipo: 'pa', f: 3500, tau: 0.5, ataque: 0.008 }), 0.25),
    ...Array.from({ length: 22 }, (_, i) => golpe(i * 0.024, ruido(0.012, { f: 2500 + 1500 * (azar() + 1), q: 2, tau: 0.003 }), 0.9))],
  /* Balido: diente de sierra con temblor, pasado por los formantes de una «e». */
  oveja: () => [[0, balido(0.6), 1]],
  resultado: () => [...[0, 0.06, 0.12, 0.18, 0.24, 0.3].map((t, i) => golpe(t, caja(), 0.25 + i * 0.07)),
    ...acorde(metal, 0.38, 'C5 E5 G5', 0.35, 0.4), golpe(0.38, bombo()), golpe(0.38, pandereta())],
  victoria: () => [...serie(metal, 'C5 C5 C5', 0.13, 0.09, 0.5), n(metal, 0.39, 'E5', 0.2, 0.5), n(metal, 0.61, 'D5', 0.12, 0.5),
    ...acorde(metal, 0.76, 'C5 E5 G5 C6', 0.7, 0.35), n(tuba, 0.76, 'C3', 0.7, 0.5), golpe(0.76, palmas()), golpe(0.9, palmas(), 0.7),
    golpe(0.76, pandereta()), ...serie(glock, 'C6 E6 G6 C7', 0.07, 0.2, 0.4, 0.76)],
  toque: () => [golpe(0, madera(1300), 1)],
};

function balido(dur) {
  const y = barrido(390, 350, dur, { ataque: 0.012, armonicos: Array.from({ length: 12 }, (_, i) => [i + 1, 1 / (i + 1)]) });
  const formantes = [[700, 5], [1700, 7], [2600, 8]].map(([f, q]) => filtro('banda', f, q));
  return y.map((v, i) => {
    const t = i / 32000;
    return formantes.reduce((s, f) => s + f(v), 0) * (0.55 + 0.45 * Math.cos(2 * Math.PI * 11 * t));
  });
}
