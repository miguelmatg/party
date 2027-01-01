/* La música, nota a nota. Melodía: "nota:pulsos" (r = silencio), compases separados por «|».
   Acordes: uno por compás, o dos con «/». Todo es original. */
const A = (acordes, melodia) => ({ acordes, melodia });

/* Pasodoble tranquilo. */
const sala = {
  pulsos: 2, bpm: 100, tono: 'C', kbps: 48,
  partes: {
    A: A('C C G7 G7 G7 G7 C/G7 C', `E5:.5 G5:.5 C6:1 | B5:.25 C6:.25 B5:.25 A5:.25 G5:1 | F5:.5 G5:.5 A5:.5 B5:.5 | D6:1.5 B5:.5 |
      D5:.5 F5:.5 B5:1 | A5:.25 B5:.25 A5:.25 G5:.25 F5:1 | E5:.5 G5:.5 F5:.5 D5:.5 | C5:1.5 r:.5`),
    B: A('Am Am E7 E7 Dm Am E7 Am', `A5:.75 B5:.25 C6:.5 A5:.5 | E5:1.5 r:.5 | G#5:.75 A5:.25 B5:.5 G#5:.5 | E5:1.5 r:.5 |
      F5:.5 A5:.5 D6:.5 C6:.5 | B5:.5 C6:.5 A5:1 | G#5:.5 B5:.5 D6:.5 B5:.5 | A5:1.5 r:.5`),
    C: A('F F C7 C7 Bb F G7 G7', `A5:1 C6:.5 A5:.5 | F5:1 A5:1 | G5:1 Bb5:.5 G5:.5 | E5:1 C5:1 |
      D5:.5 F5:.5 Bb5:.5 D6:.5 | C6:1 A5:1 | B5:.5 A5:.5 G5:.5 F5:.5 | D5:.5 G5:.5 B4:.5 D5:.5`),
  },
  orden: 'A B A C',
};

/* Vals ligero: suena mucho rato, así que poca percusión. */
const tablero = {
  pulsos: 3, bpm: 138, tono: 'G', kbps: 36, abr: true,
  partes: {
    A: A('G G D7 D7 D7 D7 G G', `D5:1 G5:1 B5:1 | B5:2 A5:1 | A5:1 F#5:1 D5:1 | C6:2 A5:1 |
      D5:1 F#5:1 A5:1 | C6:1 B5:1 A5:1 | B5:1 G5:1 D5:1 | G5:2 r:1`),
    B: A('Em Em C C Am D7 G D7', `E5:1.5 F#5:.5 G5:1 | B5:3 | C6:1.5 B5:.5 A5:1 | G5:3 |
      A5:1 C6:1 E6:1 | D6:1 C6:1 A5:1 | B5:2 G5:1 | F#5:1 A5:1 r:1`),
    C: A('C C G G Am D7 G G', `E5:1 G5:1 C6:1 | E6:2 D6:1 | D6:1 B5:1 G5:1 | B5:2 r:1 |
      C6:1 B5:1 A5:1 | F#5:1 G5:1 A5:1 | G5:1 B5:1 D6:1 | G5:2 r:1`),
    /* El respiro: solo bajo y glockenspiel. */
    D: A('C G C G Am Em D7 D7', `E5:1 G5:1 C6:1 | B5:2 D6:1 | C6:1 G5:1 E5:1 | G5:3 |
      A5:1 C6:1 E6:1 | B5:2 G5:1 | A5:1 F#5:1 D5:1 | D6:2 r:1`),
  },
  /* A B A' C (respiro) B' A C' A''. «parte:estilo» cambia quién lleva la melodía y el arreglo. */
  orden: 'A B A:clarinete C D:desnuda B:marimba A C:clarinete A:fiesta',
};

/* Polca viva. */
const juego = {
  pulsos: 2, bpm: 140, tono: 'F', kbps: 48,
  partes: {
    A: A('F F C7 C7 C7 C7 F F', `C5:.5 F5:.5 A5:.5 F5:.5 | C6:.5 A5:.5 F5:1 | E5:.5 G5:.5 Bb5:.5 G5:.5 | C6:.5 Bb5:.5 G5:1 |
      E5:.25 F5:.25 G5:.5 E5:.5 C5:.5 | Bb5:.5 A5:.5 G5:.5 E5:.5 | F5:.25 G5:.25 A5:.5 C6:.5 A5:.5 | F5:1 r:1`),
    B: A('Bb F C7 F Bb F G7 C7', `D6:.5 D6:.5 Bb5:.5 D6:.5 | C6:.5 A5:.5 F5:1 | Bb5:.5 G5:.5 E5:.5 G5:.5 | A5:1 F5:1 |
      D5:.5 F5:.5 Bb5:.5 D6:.5 | C6:.5 F6:.5 C6:1 | B5:.5 D6:.5 B5:.5 G5:.5 | C6:.5 Bb5:.5 G5:.5 E5:.5`),
    C: A('Dm Dm Gm Gm C7 C7 F C7', `A5:.25 A5:.25 A5:.5 D6:.5 A5:.5 | F5:.5 E5:.5 D5:1 | Bb5:.25 Bb5:.25 Bb5:.5 D6:.5 Bb5:.5 | G5:.5 A5:.5 Bb5:1 |
      G5:.5 C6:.5 Bb5:.5 G5:.5 | E5:.5 G5:.5 Bb5:.5 C6:.5 | A5:.5 F5:.5 C5:.5 F5:.5 | G5:.5 E5:.5 C5:1`),
  },
  orden: 'A B A C',
};

/* Fanfarria (una vez) y bucle festivo. */
const final = {
  pulsos: 2, bpm: 132, tono: 'D', kbps: 48,
  entrada: {
    pulsos: 4,
    ...A('D G A7 D/A7 D', `A4:.5 D5:.5 F#5:.5 A5:.5 D6:1.5 r:.5 | B5:.75 B5:.25 B5:.5 D6:.5 G5:1 B5:1 |
      C#6:.75 C#6:.25 C#6:.5 E6:.5 A5:1 C#6:1 | D6:.5 A5:.5 F#5:.5 D6:.5 C#6:.5 B5:.5 C#6:.5 E6:.5 | D6:3 r:1`),
  },
  partes: {
    A: A('D D A7 A7 A7 A7 D D', `F#5:.5 A5:.5 D6:.5 A5:.5 | F#5:.5 A5:.5 D6:1 | G5:.5 A5:.5 C#6:.5 A5:.5 | E6:.5 C#6:.5 A5:1 |
      C#6:.25 D6:.25 E6:.5 C#6:.5 A5:.5 | G5:.5 B5:.5 A5:.5 G5:.5 | F#5:.5 D5:.5 F#5:.5 A5:.5 | D6:1 r:1`),
    B: A('G D A7 D G D E7 A7', `B5:.5 D6:.5 B5:.5 G5:.5 | A5:.5 D6:.5 A5:.5 F#5:.5 | G5:.5 E5:.5 G5:.5 C#6:.5 | D6:1 A5:1 |
      G5:.5 B5:.5 D6:.5 B5:.5 | A5:.5 F#5:.5 D5:1 | E5:.5 G#5:.5 B5:.5 D6:.5 | C#6:.5 B5:.5 A5:.5 G5:.5`),
  },
  orden: 'A B',
};

export const PIEZAS = { sala, tablero, juego, final };
