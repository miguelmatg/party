/* `npm run sonido`: escribe public/son/*.mp3 y src/sonido/lista.ts. Necesita ffmpeg. */
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { seccion } from './arreglo.mjs';
import { EFECTOS } from './efectos.mjs';
import { PIEZAS } from './musica.mjs';
import { acabar, nivelar, pista, SR, wav } from './sintetizador.mjs';

const raiz = fileURLToPath(new URL('../../', import.meta.url));
const tmp = mkdtempSync(join(tmpdir(), 'son-'));
mkdirSync(join(raiz, 'public/son'), { recursive: true });
function mp3(nombre, x, kbps, extra = []) {
  const origen = join(tmp, `${nombre}.wav`), destino = join(raiz, `public/son/${nombre}.mp3`);
  writeFileSync(origen, wav(x));
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', origen, '-c:a', 'libmp3lame', '-b:a', `${kbps}k`, '-ac', '1', ...extra, '-map_metadata', '-1', destino]);
  console.log(nombre, `${(x.length / SR).toFixed(2)} s`, `${(statSync(destino).size / 1024).toFixed(0)} KB`);
}
const s = (v) => Math.round(v * 1e6) / 1e6;

/* Efectos: uno detrás de otro, con un respiro entre ellos. */
const trozos = [], tiempos = [];
let total = Math.round(0.1 * SR);
for (const [nombre, receta] of Object.entries(EFECTOS)) {
  const p = pista(3);
  for (const [t, b, g] of receta()) p.pon(t, b, g * 0.4, nombre === 'toque' || nombre === 'paso' ? 0.08 : 0.22);
  let x = nivelar(acabar(p), -16, true);
  let fin = x.length;
  while (Math.abs(x[fin - 1]) < 0.01) fin--;
  x = x.slice(0, fin);
  const cola = Math.min(fin, Math.round(0.03 * SR));
  for (let i = 0; i < cola; i++) x[fin - 1 - i] *= i / cola;
  /* La duración cuenta con ese retraso, para no cortar la cola. */
  tiempos.push([nombre, s(total / SR), s(fin / SR + 1105 / 48000)]);
  trozos.push([total, x]);
  total += fin + Math.round(0.12 * SR);
}
const efectos = new Float32Array(total);
for (const [i, x] of trozos) efectos.set(x, i);
/* A 48 kHz, el relleno que mete el MP3 (1105 muestras) son 23 ms: es lo que se retrasa un efecto en los
   decodificadores que no lo quitan. `inicio` no se mueve, para no comerse el ataque en los que sí. */
mp3('efectos', efectos, 48, ['-ar', '48000']);

/* Música. El bucle se sintetiza circular (las colas dan la vuelta) y el archivo lleva de más un trozo
   de la vuelta siguiente: así `inicio` y `fin` caen en señal periódica y da igual lo que retrase el MP3. */
const CABEZA = 0.05, ENTRA = 0.3, SOBRA = 0.6;
const bucles = {};
for (const [nombre, pieza] of Object.entries(PIEZAS)) {
  const pulso = 60 / pieza.bpm, orden = pieza.orden.split(' ').map((o) => o.split(':'));
  const largo = Math.round(orden.length * 8 * pieza.pulsos * pulso * SR);
  const p = pista(largo / SR, true);
  let t = 0;
  for (const [parte, estilo] of orden) t = seccion(p, t, pieza.partes[parte], { ...pieza, nombre, parte, estilo });
  const vuelta = acabar(p, true);

  let antes = new Float32Array(0), cola = antes;
  if (pieza.entrada) {
    const e = pista(20);
    const dura = seccion(e, 0, pieza.entrada, { ...pieza.entrada, bpm: pieza.bpm, nombre, fanfarria: true });
    const x = acabar(e), n = Math.round(dura * SR);
    antes = x.slice(0, n);
    cola = x.slice(n, n + Math.round(0.4 * SR));
  }
  const cabeza = Math.round(CABEZA * SR), base = cabeza + antes.length;
  const x = new Float32Array(base + largo + Math.round((ENTRA + SOBRA) * SR));
  x.set(antes, cabeza);
  for (let i = base; i < x.length; i++) x[i] = vuelta[(i - base) % largo];
  for (let i = 0; i < cola.length; i++) x[base + i] += cola[i] * Math.min(1, (cola.length - i) / (0.2 * SR));
  const y = nivelar(x, -20);
  mp3(nombre, y, pieza.kbps, pieza.abr ? ['-abr', '1'] : []);
  const inicio = base + Math.round((pieza.entrada ? 0.5 : ENTRA) * SR);
  bucles[nombre] = [s(inicio / SR), s((inicio + largo) / SR)];
}

const union = (a) => a.map((n) => `'${n}'`).join(' | ');
writeFileSync(join(raiz, 'src/sonido/lista.ts'), `/* Generado por \`npm run sonido\` (arte/sonido). No editar. */
export type Efecto = ${union(tiempos.map((e) => e[0]))};
export type Pieza = ${union(Object.keys(bucles))};

/** Rutas relativas a la raíz de la web. */
export const ARCHIVO_EFECTOS = 'son/efectos.mp3';
/** [inicio, duración] en segundos dentro del archivo de efectos. */
export const EFECTOS: Record<Efecto, [number, number]> = {
${tiempos.map(([n, i, d]) => `  ${n}: [${i}, ${d}],`).join('\n')}
};
/** Se empieza en 0 y, al llegar a \`fin\`, se vuelve a \`inicio\` (loopStart y loopEnd). */
export const PIEZAS: Record<Pieza, { archivo: string; inicio: number; fin: number }> = {
${Object.entries(bucles).map(([n, [i, f]]) => `  ${n}: { archivo: 'son/${n}.mp3', inicio: ${i}, fin: ${f} },`).join('\n')}
};
`);
rmSync(tmp, { recursive: true });
