/* El sonido del móvil: osciladores flojos. Sin Web Audio no suena y se juega igual. */
import { despertar as abrir, hayContexto, tono as sintetizar } from '../sonido/contexto.ts';

/* El móvil deja el audio suspendido cuando no suena nada. */
const REPOSO = 1500;
/* Si tarda más en despertar (nadie lo ha tocado aún), el sonido ya no viene a cuento. */
const TARDE = 500;
let reposo = 0;
let durmiendo = false;

function dormir(tras: number) {
  clearTimeout(reposo);
  reposo = window.setTimeout(() => {
    const c = hayContexto();
    if (!c || c.state !== 'running') return;
    durmiendo = true;
    (c.suspend() as Promise<void> | undefined)?.catch(() => {});
  }, tras + REPOSO);
}

/** Hay que llamarlo desde un toque. */
export function despertar() {
  durmiendo = false;
  abrir();
  dormir(0);
}
const CLAVE = 'party-eco-mudo';
/* Una nota por color: mi, do, sol y do agudo. */
const NOTAS = [329.6, 261.6, 392, 523.3];

export function estaMudo(): boolean {
  try { return localStorage.getItem(CLAVE) === '1'; } catch { return false; }
}
let mudo = estaMudo();
export function silenciar(si: boolean) {
  mudo = si;
  try { localStorage.setItem(CLAVE, si ? '1' : '0'); } catch { /* sin almacenamiento */ }
}

function tono(hz: number, ms: number, tipo: OscillatorType, fuerza: number, tras = 0) {
  const c = hayContexto();
  if (mudo || !c) return;
  const suena = () => sintetizar(hz, ms, tipo, fuerza, undefined, tras);
  if (c.state === 'running' && !durmiendo) suena();
  else {
    durmiendo = false;
    const desde = Date.now();
    (c.resume() as Promise<void> | undefined)?.then(() => { if (Date.now() - desde < TARDE) suena(); }, () => {});
  }
  dormir(tras + ms);
}

export const tocarNota = (color: number, ms: number) => tono(NOTAS[color]!, ms, 'triangle', 0.18);
export const tocarFallo = () => tono(110, 500, 'sawtooth', 0.1);
/** «Te toca tirar»: dos notas, si el audio ya se había despertado alguna vez. */
export const tocarAviso = () => { tono(NOTAS[2]!, 140, 'triangle', 0.2); tono(NOTAS[3]!, 220, 'triangle', 0.2, 130); };
