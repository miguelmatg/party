/*
 * La voz que lee las instrucciones en la pantalla (docs/voz.md): un MP3 por frase, que se pide
 * cuando toca. Si no llega o el audio está dormido, no se dice y nada más.
 */
import { conVersion } from '../version.ts';
import { contexto } from './contexto.ts';
import { tapar } from './sonido.ts';

/* Lo que se espera al archivo. */
const TOPE = 4000;

/* La última descargada, para repetirla sin pedirla otra vez. */
let guardada: { clave: string; audio: AudioBuffer } | null = null;
let fuente: AudioBufferSourceNode | null = null;
/* Lo que se está pidiendo; `callar` lo olvida y así, al llegar, no suena. */
let pedido: { plazo: number } | null = null;

export function callar(): void {
  if (pedido) clearTimeout(pedido.plazo);
  pedido = null;
  if (!fuente) return;
  fuente.onended = null;
  fuente.stop();
  fuente = null;
  tapar(false);
}

function sonar(ctx: AudioContext, audio: AudioBuffer) {
  if (ctx.state !== 'running' || document.hidden) return;
  fuente = ctx.createBufferSource();
  fuente.buffer = audio;
  fuente.connect(ctx.destination);
  fuente.onended = () => { fuente = null; tapar(false); };
  tapar(true);
  fuente.start(0);
}

/** Dice la frase, si no está ya diciendo o pidiendo una. */
export function decir(clave: string): void {
  const ctx = contexto();
  if (!ctx || fuente || pedido || ctx.state !== 'running' || document.hidden) return;
  if (guardada?.clave === clave) return sonar(ctx, guardada.audio);
  const este = { plazo: window.setTimeout(() => { pedido = null; }, TOPE) };
  pedido = este;
  const fallo = () => { if (pedido === este) callar(); };
  fetch(conVersion(`son/voz/${clave}.mp3`))
    .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(clave))))
    .then((datos) => {
      const p = ctx.decodeAudioData(datos, (audio) => {
        guardada = { clave, audio };
        if (pedido !== este) return;
        callar();
        sonar(ctx, audio);
      }, fallo) as Promise<unknown> | undefined;
      p?.catch(() => {});
    })
    .catch(fallo);
}

/* Con la pestaña oculta calla, y no sigue al volver. */
document.addEventListener('visibilitychange', () => { if (document.hidden) callar(); });
