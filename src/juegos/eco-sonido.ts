/* El sonido de «Eco»: osciladores flojos. Sin Web Audio no suena y se juega igual. */
const CLAVE = 'party-eco-mudo';
/* Una nota por color: mi, do, sol y do agudo. */
const NOTAS = [329.6, 261.6, 392, 523.3];

let ctx: AudioContext | null = null;

export function estaMudo(): boolean {
  try { return localStorage.getItem(CLAVE) === '1'; } catch { return false; }
}
let mudo = estaMudo();
export function silenciar(si: boolean) {
  mudo = si;
  try { localStorage.setItem(CLAVE, si ? '1' : '0'); } catch { /* sin almacenamiento */ }
}

/** Hay que llamarlo desde un toque: iOS no deja sonar nada antes. */
export function despertar() {
  try {
    if (!ctx) {
      const Hay = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Hay) return;
      ctx = new Hay();
    }
    if (ctx.state !== 'running') {
      void ctx.resume();
      /* Un sonido vacío dentro del toque termina de abrir el audio en los iOS viejos. */
      const s = ctx.createBufferSource();
      s.buffer = ctx.createBuffer(1, 1, 22050);
      s.connect(ctx.destination);
      s.start(0);
    }
  } catch { ctx = null; }
}

function tono(hz: number, ms: number, tipo: OscillatorType, fuerza: number) {
  if (mudo || !ctx || ctx.state !== 'running') return;
  try {
    const o = ctx.createOscillator(), g = ctx.createGain();
    const ya = ctx.currentTime, fin = ya + ms / 1000;
    o.type = tipo;
    o.frequency.value = hz;
    g.gain.setValueAtTime(0.0001, ya);
    g.gain.linearRampToValueAtTime(fuerza, ya + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, fin);
    o.connect(g);
    g.connect(ctx.destination);
    o.start(ya);
    o.stop(fin + 0.02);
  } catch { /* sin sonido */ }
}

export const tocarNota = (color: number, ms: number) => tono(NOTAS[color]!, ms, 'triangle', 0.18);
export const tocarFallo = () => tono(110, 500, 'sawtooth', 0.1);
