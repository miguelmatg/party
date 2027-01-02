/*
 * Lo que suena en la pantalla grande (docs/sonido.md): un AudioContext, dos volúmenes y un
 * limitador. Sin Web Audio o sin algún archivo, no suena y nada más.
 */
import { conVersion } from '../version.ts';
import { alEstado, contexto, despertar as abrir } from './contexto.ts';
import { ARCHIVO_EFECTOS, EFECTOS, PIEZAS, type Efecto, type Pieza } from './lista.ts';
import type { Ajustes } from './ajustes.ts';

export type { Efecto, Pieza };

/* Apagado, bajo y normal. */
const MUSICA = [0, 0.3, 0.6], FUERZA = [0, 0.45, 0.9];
const FUNDIDO = 0.6, FLOJO = 0.4, TAPADA = 0.35, REPITE = 0.06;

interface Mesa { ctx: AudioContext; musica: GainNode; flojo: GainNode; efectos: GainNode }
let mesa: Mesa | null = null;
let niveles: Ajustes = { musica: 2, efectos: 2, voz: 1 };
let bajada = false;
/* Mientras habla la voz. */
let tapada = false;
const fondo = () => (bajada ? FLOJO : 1) * (tapada ? TAPADA : 1);

let quiere: Pieza | null = null;
let sonando: { pieza: Pieza; fuente: AudioBufferSourceNode; gana: GainNode } | null = null;

/* La última de «tablero» y «juego»: la que se guarda mientras suena otra. */
let reciente: Pieza | null = null;

const listos: { [url: string]: AudioBuffer } = {};
const pedidos: { [url: string]: boolean } = {};
const ultimo: Partial<Record<Efecto, number>> = {};
const nada = () => {};

/* Lo que se espera antes de volver a pedir lo que no ha llegado. */
const REINTENTOS = [5000, 20000];

function cargar(ctx: AudioContext, url: string, alLlegar: () => void, sirve: () => boolean = () => true) {
  if (listos[url] || pedidos[url]) return;
  pedidos[url] = true;
  const olvidar = () => { pedidos[url] = false; };
  const pedir = (intento: number) => {
    fetch(conVersion(url))
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(url))))
      .then((datos) => {
        if (!sirve()) { olvidar(); return; }
        /* Con devoluciones de llamada: es lo que entienden los Safari viejos. */
        const p = ctx.decodeAudioData(datos, (b) => { olvidar(); listos[url] = b; alLlegar(); }, nada) as Promise<unknown> | undefined;
        p?.catch(nada);
      })
      .catch(() => {
        if (intento >= REINTENTOS.length) { olvidar(); return; }
        window.setTimeout(() => (sirve() ? pedir(intento + 1) : olvidar()), REINTENTOS[intento]);
      });
  };
  pedir(0);
}

/* La música decodificada ocupa mucho: como mucho dos piezas, y «sala» y «final» solo mientras suenan. */
function soltar() {
  for (const p of Object.keys(PIEZAS) as Pieza[]) {
    const corta = p === 'sala' || p === 'final';
    const sobra = !niveles.musica || (p !== quiere && (corta || ((quiere === 'sala' || quiere === 'final') && p !== reciente)));
    if (sobra) delete listos[PIEZAS[p].archivo];
  }
}

function montar(): Mesa | null {
  if (mesa) return mesa;
  const ctx = contexto();
  if (!ctx) return null;
  try {
    const limite = ctx.createDynamicsCompressor();
    limite.threshold.value = -6;
    limite.knee.value = 6;
    limite.ratio.value = 12;
    limite.attack.value = 0.003;
    limite.release.value = 0.25;
    limite.connect(ctx.destination);
    const musica = ctx.createGain(), flojo = ctx.createGain(), efectos = ctx.createGain();
    musica.gain.value = MUSICA[niveles.musica]!;
    efectos.gain.value = FUERZA[niveles.efectos]!;
    flojo.gain.value = fondo();
    flojo.connect(musica);
    musica.connect(limite);
    efectos.connect(limite);
    mesa = { ctx, musica, flojo, efectos };
  } catch { return null; }
  /* Con la pestaña oculta, todo se calla. */
  const mirar = () => { const p = (document.hidden ? ctx.suspend() : ctx.resume()) as Promise<void> | undefined; p?.catch(nada); };
  document.addEventListener('visibilitychange', mirar);
  if (document.hidden) mirar();
  cargar(ctx, ARCHIVO_EFECTOS, nada);
  return mesa;
}

function rampa(ctx: AudioContext, p: AudioParam, a: number, dura: number) {
  const ya = ctx.currentTime, desde = p.value;
  p.cancelScheduledValues(ya);
  p.setValueAtTime(desde, ya);
  p.linearRampToValueAtTime(a, ya + dura);
}

/* Deja sonando lo que se quiere, con un fundido. */
function poner() {
  const m = montar();
  if (!m) return;
  const { ctx } = m;
  /* Con la música apagada no se descarga ni suena nada. */
  const toca = niveles.musica ? quiere : null;
  if (quiere === 'tablero' || quiere === 'juego') reciente = quiere;
  soltar();
  if (sonando && sonando.pieza !== toca) {
    rampa(ctx, sonando.gana.gain, 0, FUNDIDO);
    sonando.fuente.stop(ctx.currentTime + FUNDIDO);
    sonando = null;
  }
  if (!toca || sonando) return;
  const { archivo, inicio, fin } = PIEZAS[toca];
  const b = listos[archivo];
  if (!b) { cargar(ctx, archivo, poner, () => !!niveles.musica && quiere === toca); return; }
  const fuente = ctx.createBufferSource(), gana = ctx.createGain();
  fuente.buffer = b;
  fuente.loop = true;
  fuente.loopStart = inicio;
  fuente.loopEnd = fin;
  gana.gain.setValueAtTime(0, ctx.currentTime);
  gana.gain.linearRampToValueAtTime(1, ctx.currentTime + FUNDIDO);
  fuente.connect(gana);
  gana.connect(m.flojo);
  fuente.onended = () => gana.disconnect();
  fuente.start(0);
  sonando = { pieza: toca, fuente, gana };
}

export function musica(p: Pieza | null): void {
  quiere = p;
  poner();
}

/** La música, más floja (en la prueba y el resultado). */
export function flojo(si: boolean): void {
  bajada = si;
  if (mesa) rampa(mesa.ctx, mesa.flojo.gain, fondo(), FUNDIDO);
}

/** Aún más baja mientras habla la voz. Los efectos siguen igual. */
export function tapar(si: boolean): void {
  tapada = si;
  if (mesa) rampa(mesa.ctx, mesa.flojo.gain, fondo(), 0.25);
}

export function sonar(e: Efecto, opciones: { tono?: number; volumen?: number } = {}): void {
  const m = montar();
  const b = listos[ARCHIVO_EFECTOS];
  if (!m) return;
  if (!b) { cargar(m.ctx, ARCHIVO_EFECTOS, nada); return; }
  const { ctx } = m;
  /* Dormido no se encola: al despertar sonaría todo de golpe. */
  if (ctx.state !== 'running' || document.hidden || !niveles.efectos) return;
  if (ctx.currentTime - (ultimo[e] ?? -1) < REPITE) return;
  ultimo[e] = ctx.currentTime;
  const [inicio, dura] = EFECTOS[e];
  const fuente = ctx.createBufferSource();
  fuente.buffer = b;
  fuente.playbackRate.value = opciones.tono ?? 1;
  if (opciones.volumen === undefined) fuente.connect(m.efectos);
  else {
    const g = ctx.createGain();
    g.gain.value = opciones.volumen;
    fuente.connect(g);
    g.connect(m.efectos);
    fuente.onended = () => g.disconnect();
  }
  fuente.start(0, inicio, dura);
}

export function volumen(v: Ajustes): void {
  niveles = v;
  if (!mesa) return;
  rampa(mesa.ctx, mesa.musica.gain, MUSICA[v.musica]!, 0.15);
  rampa(mesa.ctx, mesa.efectos.gain, FUERZA[v.efectos]!, 0.15);
  poner();
}

/** Si aún no le dejan sonar. */
export function dormido(): boolean {
  const ctx = montar()?.ctx;
  return !!ctx && ctx.state !== 'running';
}

export function despertar(): void {
  montar();
  if (!document.hidden) abrir();
}

export function alDespertar(oye: (despierto: boolean) => void): () => void {
  const ctx = montar()?.ctx;
  /* Sin Web Audio no hay nada que despertar. */
  if (!ctx) { oye(true); return nada; }
  const mirar = () => oye(ctx.state === 'running');
  mirar();
  return alEstado(mirar);
}
