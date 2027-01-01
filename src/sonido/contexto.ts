/* El único AudioContext de la página, para la pantalla y para el móvil. Sin Web Audio, null. */
let ctx: AudioContext | null = null;
const oyen = new Set<() => void>();
const avisar = () => oyen.forEach((f) => f());

/** El que haya, sin crearlo. */
export const hayContexto = () => ctx;

export function contexto(): AudioContext | null {
  if (ctx) return ctx;
  try {
    const Hay = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (Hay) (ctx = new Hay()).onstatechange = avisar;
  } catch { ctx = null; }
  return ctx;
}

/** Avisa cuando se duerme o se despierta. Devuelve cómo dejar de oír. */
export function alEstado(f: () => void): () => void {
  oyen.add(f);
  return () => { oyen.delete(f); };
}

/** Hay que llamarlo desde un toque o una tecla: antes no dejan sonar nada. */
export function despertar() {
  const c = contexto();
  if (!c || c.state === 'running') return;
  try {
    const p = c.resume() as Promise<void> | undefined;
    if (p) p.then(avisar, () => {});
    /* Un sonido vacío dentro del toque termina de abrir el audio en los iOS viejos. */
    const s = c.createBufferSource();
    s.buffer = c.createBuffer(1, 1, 22050);
    s.connect(c.destination);
    s.start(0);
  } catch { /* sin sonido */ }
}

/** Una nota de oscilador. Solo si ya está despierto: ni crea el contexto ni espera. */
export function tono(hz: number, ms: number, tipo: OscillatorType, fuerza: number, salida?: AudioNode, tras = 0) {
  if (!ctx || ctx.state !== 'running') return;
  try {
    const o = ctx.createOscillator(), g = ctx.createGain();
    const ya = ctx.currentTime + tras / 1000, fin = ya + ms / 1000;
    o.type = tipo;
    o.frequency.value = hz;
    g.gain.setValueAtTime(0.0001, ya);
    g.gain.linearRampToValueAtTime(fuerza, ya + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, fin);
    o.connect(g);
    g.connect(salida ?? ctx.destination);
    o.start(ya);
    o.stop(fin + 0.02);
  } catch { /* sin sonido */ }
}
