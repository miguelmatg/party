/* Sintetizador mínimo: todo son muestras mono a 32 kHz en un Float32Array. */
export const SR = 32000;
const TAU = Math.PI * 2;

/* Azar con semilla: cada fabricación da los mismos archivos. */
let semilla = 12345;
export const azar = () => ((semilla = (semilla * 16807) % 2147483647) / 2147483647) * 2 - 1;

/* midi ↔ nombre: 'C4' = 60, 'F#5', 'Bb3'. */
export const nota = (n) => {
  const [, l, a, o] = /^([A-G])([#b]?)(\d)$/.exec(n);
  return { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[l] + (a === '#' ? 1 : a === 'b' ? -1 : 0) + 12 * (+o + 1);
};
export const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);

export function filtro(tipo, f, q = 0.707) {
  const w = (TAU * f) / SR, c = Math.cos(w), al = Math.sin(w) / (2 * q), a0 = 1 + al;
  const [b0, b1, b2] = tipo === 'pa' ? [(1 + c) / 2, -(1 + c), (1 + c) / 2] : tipo === 'pb' ? [(1 - c) / 2, 1 - c, (1 - c) / 2] : [al, 0, -al];
  return biquad(b0 / a0, b1 / a0, b2 / a0, (-2 * c) / a0, (1 - al) / a0);
}
export function biquad(b0, b1, b2, a1, a2) {
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  return (x) => {
    const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1; x1 = x; y2 = y1; y1 = y;
    return y;
  };
}

/* Envolvente: ataque lineal, caída exponencial (tau) y suelta al acabar la nota. */
const env = (t, dur, ataque, tau, suelta) =>
  Math.min(1, t / ataque) * (tau ? Math.exp(-t / tau) : 1) * (t > dur ? Math.max(0, 1 - (t - dur) / suelta) : 1);

/* Suma de armónicos: [múltiplo, amplitud]; las desafinaciones (en cents) son lengüetas. */
function aditivo({ armonicos, cents = [0], ataque = 0.008, tau = 0, suelta = 0.05, vibrato = 0, caidaAguda = 0 }) {
  return (f, dur) => {
    const y = new Float32Array(Math.ceil((dur + suelta) * SR));
    for (const c of cents) {
      const f0 = f * 2 ** (c / 1200);
      for (const [m, a] of armonicos) {
        if (f0 * m > SR * 0.42) continue;
        let fase = (azar() + 1) * Math.PI * (cents.length > 1 ? 1 : 0);
        for (let i = 0; i < y.length; i++) {
          const t = i / SR;
          fase += (TAU * f0 * m * (1 + vibrato * Math.sin(TAU * 5.5 * t))) / SR;
          const agudo = caidaAguda ? Math.exp((-t * (m - 1)) / caidaAguda) : 1;
          y[i] += (Math.sin(fase) * a * agudo * env(t, dur, ataque, tau, suelta)) / cents.length;
        }
      }
    }
    return y;
  };
}
const serie = (n, f) => Array.from({ length: n }, (_, i) => [i + 1, f(i + 1)]);

export const acordeon = aditivo({ armonicos: serie(12, (n) => (n % 2 ? 1 : 0.6) / n ** 1.25), cents: [-9, 0, 10], ataque: 0.012, suelta: 0.05, vibrato: 0.0015 });
export const clarinete = aditivo({ armonicos: [[1, 1], [3, 0.45], [5, 0.2], [7, 0.08]], ataque: 0.014, suelta: 0.06, vibrato: 0.002 });
export const tuba = aditivo({ armonicos: [[1, 1], [2, 0.65], [3, 0.35], [4, 0.18], [5, 0.08]], ataque: 0.012, tau: 0.7, suelta: 0.06 });
export const metal = aditivo({ armonicos: serie(10, (n) => 1 / n), cents: [-5, 6], ataque: 0.014, suelta: 0.08, vibrato: 0.003, caidaAguda: 3 });
export const glock = aditivo({ armonicos: [[1, 1], [2.76, 0.35], [5.4, 0.12]], ataque: 0.002, tau: 0.25, suelta: 0.3 });
export const marimba = aditivo({ armonicos: [[1, 1], [3.9, 0.25], [9.2, 0.06]], ataque: 0.002, tau: 0.09, suelta: 0.1 });

/* Ruido filtrado con caída. */
export function ruido(dur, { tipo = 'banda', f = 2000, q = 1, tau = 0.03, ataque = 0.001 } = {}) {
  const y = new Float32Array(Math.ceil(dur * SR)), h = filtro(tipo, f, q);
  for (let i = 0; i < y.length; i++) {
    const t = i / SR;
    y[i] = h(azar()) * env(t, dur - 0.005, ataque, tau, 0.005);
  }
  return y;
}
/* Tono que se desliza de f0 a f1. */
export function barrido(f0, f1, dur, { tau = 0, ataque = 0.004, armonicos = [[1, 1]] } = {}) {
  const y = new Float32Array(Math.ceil(dur * SR));
  let fase = 0;
  for (let i = 0; i < y.length; i++) {
    const t = i / SR;
    fase += (TAU * f0 * (f1 / f0) ** (t / dur)) / SR;
    for (const [m, a] of armonicos) y[i] += Math.sin(fase * m) * a * env(t, dur - 0.02, ataque, tau, 0.02);
  }
  return y;
}
const suma = (...capas) => {
  const y = new Float32Array(Math.max(...capas.map(([b, , d = 0]) => b.length + Math.round(d * SR))));
  for (const [b, g, d = 0] of capas) {
    const o = Math.round(d * SR);
    for (let i = 0; i < b.length; i++) y[i + o] += b[i] * g;
  }
  return y;
};

export const palmas = () => suma(
  ...[0, 0.009, 0.019].map((d) => [ruido(0.03, { f: 1300, q: 1.2, tau: 0.008 }), 1, d]),
  [ruido(0.14, { f: 1500, q: 0.9, tau: 0.04 }), 0.6, 0.022]);
export const caja = () => suma([ruido(0.16, { f: 2600, q: 0.7, tau: 0.045 }), 1.2], [barrido(230, 170, 0.1, { tau: 0.03 }), 0.5]);
export const pandereta = () => suma(
  [ruido(0.14, { tipo: 'pa', f: 6000, tau: 0.035, ataque: 0.004 }), 0.6],
  [aditivo({ armonicos: [[1, 1], [1.17, 0.8], [1.43, 0.7]], ataque: 0.003, tau: 0.04 })(6100, 0.1), 0.15]);
export const bombo = () => suma([barrido(170, 95, 0.16, { tau: 0.06 }), 1], [ruido(0.02, { tipo: 'pb', f: 900, tau: 0.006 }), 0.5]);
export const madera = (f) => suma([barrido(f * 1.04, f, 0.09, { tau: 0.018, ataque: 0.001 }), 1], [ruido(0.015, { f: f * 2.5, q: 2, tau: 0.004 }), 0.8]);
export { suma };

/* Pista con envío a reverberación. En modo circular, lo que se sale por el final vuelve al principio. */
export function pista(segundos, circular = false) {
  const n = Math.round(segundos * SR), seco = new Float32Array(n), envio = new Float32Array(n);
  return {
    seco, envio,
    pon(t, b, g = 1, rev = 0.15) {
      let i = Math.round(t * SR);
      for (let k = 0; k < b.length; k++, i++) {
        if (i >= n) { if (!circular) break; i -= n; }
        seco[i] += b[k] * g;
        envio[i] += b[k] * g * rev;
      }
    },
  };
}
/* Schroeder corto: cuatro peines con algo de sordina y dos pasatodo. */
function reverb() {
  const peines = [1031, 1153, 1327, 1489].map((l) => ({ b: new Float32Array(l), i: 0, s: 0 }));
  const todos = [223, 79].map((l) => ({ b: new Float32Array(l), i: 0 }));
  return (x) => {
    let y = 0;
    for (const p of peines) {
      const v = p.b[p.i];
      p.s = v * 0.7 + p.s * 0.3;
      p.b[p.i] = x + p.s * 0.74;
      p.i = (p.i + 1) % p.b.length;
      y += v * 0.25;
    }
    for (const a of todos) {
      const v = a.b[a.i], w = y + v * 0.5;
      a.b[a.i] = w;
      a.i = (a.i + 1) % a.b.length;
      y = v - w * 0.5;
    }
    return y;
  };
}
/* Reverbera y quita graves. Circular: se dan dos vueltas y vale la segunda, así el bucle no tiene costura. */
export function acabar(p, circular = false) {
  const r = reverb(), h1 = filtro('pa', 95, 0.54), h2 = filtro('pa', 95, 1.3), y = new Float32Array(p.seco.length);
  for (let v = circular ? 0 : 1; v < 2; v++)
    for (let i = 0; i < y.length; i++) y[i] = h2(h1(p.seco[i] + r(p.envio[i])));
  return y;
}

/* Sonoridad según BS.1770 (ponderación K). */
function ponderar(x) {
  const K = Math.tan((Math.PI * 1681.974450955533) / SR), Vh = 10 ** (3.999843853973347 / 20), Vb = Vh ** 0.4996667741545416, Q = 0.7071752369554196;
  const a0 = 1 + K / Q + K * K;
  const s = biquad((Vh + (Vb * K) / Q + K * K) / a0, (2 * (K * K - Vh)) / a0, (Vh - (Vb * K) / Q + K * K) / a0, (2 * (K * K - 1)) / a0, (1 - K / Q + K * K) / a0);
  const h = filtro('pa', 38.13547087602444, 0.5003270373238773);
  return x.map((v) => h(s(v)));
}
const lufs = (ms) => -0.691 + 10 * Math.log10(ms + 1e-12);
/* corto: la ventana de 400 ms más fuerte (efectos); si no, integrada con puertas (música). */
export function sonoridad(x, corto = false) {
  const k = ponderar(x), v = Math.round(0.4 * SR), paso = Math.round(0.1 * SR), bloques = [];
  for (let i = 0; i === 0 || i + v <= k.length; i += paso) {
    let s = 0;
    for (let j = i; j < i + v; j++) s += (k[j] ?? 0) ** 2;
    bloques.push(s / v);
  }
  if (corto) return lufs(Math.max(...bloques));
  const media = (a) => a.reduce((s, b) => s + b, 0) / a.length;
  const abs = bloques.filter((b) => lufs(b) > -70), corte = lufs(media(abs)) - 10;
  return lufs(media(abs.filter((b) => lufs(b) > corte)));
}
/* Lleva a la sonoridad pedida, con limitación suave de picos (techo -2 dB). */
export function nivelar(x, objetivo, corto = false) {
  let y = x;
  for (let v = 0; v < 3; v++) {
    const g = 10 ** ((objetivo - sonoridad(y, corto)) / 20), codo = 0.5, techo = 0.79;
    y = y.map((s) => {
      const a = Math.abs(s * g);
      return a <= codo ? s * g : Math.sign(s) * (codo + (techo - codo) * Math.tanh((a - codo) / (techo - codo)));
    });
  }
  return y;
}

export function wav(x) {
  const b = Buffer.alloc(44 + x.length * 2);
  b.write('RIFF'); b.writeUInt32LE(36 + x.length * 2, 4); b.write('WAVEfmt ', 8);
  b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34);
  b.write('data', 36); b.writeUInt32LE(x.length * 2, 40);
  for (let i = 0; i < x.length; i++) b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, x[i])) * 32767), 44 + i * 2);
  return b;
}
