import { aTransform, cerca, entero, PROPORCION, type Encuadre, type Medidas } from './camara.ts';
import { PUEBLO } from './pueblo.ts';
import { imagen } from '../version.ts';
import { RITMO } from './ensayo.ts';

export type Calidad = 'alta' | 'media' | 'ligera';
/* Ancho en píxeles de cada imagen del mapa (public/img/mapa-*.webp). */
export const ANCHO_MAPA: Record<Calidad, number> = { alta: 3840, media: 2880, ligera: 1920 };

export const PASO = 340;
/* Lo que mide el dibujo de un personaje respecto al mapa. */
const PERSONAJE = { ancho: 0.0616, alto: 0.1326, pies: 0.84 };

/** Un personaje en el mapa. `img`: dirección o data URI de su dibujo. */
export interface EnMapa { id: string; img: string; casilla: number }

function nodo(clase: string, padre: Element): HTMLElement {
  const n = document.createElement('div');
  n.className = clase;
  padre.appendChild(n);
  return n;
}

/* El alto va en píxeles: animar un translate en % no lo acelera Chromium 63. */
interface Ficha { casilla: number; img: string; caja: HTMLElement; salto: HTMLElement; sitio: string; dx: number; dy: number; s: number }

/* Cuando varios comparten casilla: tamaño y huecos (en anchos de mapa), de delante atrás. */
function huecos(n: number): { s: number; x: number; y: number }[] {
  if (n === 1) return [{ s: 1, x: 0, y: 0 }];
  const s = n === 2 ? 0.88 : n === 3 ? 0.78 : n <= 6 ? 0.7 : 0.6;
  const columnas = n <= 3 ? n : n === 4 ? 2 : n <= 6 ? 3 : 4;
  const paso = n === 2 ? 0.034 : n === 3 ? 0.028 : n === 4 ? 0.03 : 0.023;
  const salida = [];
  for (let i = 0; i < n; i++) {
    const fila = Math.floor(i / columnas);
    const enFila = Math.min(columnas, n - fila * columnas);
    /* Las filas de atrás, al tresbolillo para que asomen entre las cabezas. */
    const x = ((i % columnas) - (enFila - 1) / 2) * paso + (fila % 2 ? paso * 0.4 : 0);
    salida.push({ s, x, y: -fila * (n <= 6 ? 0.03 : 0.024) });
  }
  return salida;
}

/**
 * El tablero. Cada movimiento se calcula entero antes de empezar y lo ejecuta el navegador
 * moviendo capas ya dibujadas: durante la animación no hay código ni recolocación de la página.
 */
export class Vista {
  private raiz: HTMLElement;
  private mundo: HTMLElement;
  private fichas = new Map<string, Ficha>();
  private m: Medidas;
  private camara: Encuadre;
  /** Casilla que mira la cámara de cerca; -1 si se ve el mapa entero. */
  private enfocada = -1;
  private andando: string[] = [];
  private copaEn = -1;
  private trofeo: HTMLElement | null = null;
  private halo: HTMLElement | null = null;
  private numerados: HTMLElement[] = [];
  /** Corta la animación de la cámara que esté en marcha. */
  private cortarCamara = () => {};
  private cortes = new Set<() => void>();

  constructor(raiz: HTMLElement, calidad: Calidad, fichas: EnMapa[]) {
    this.raiz = raiz;
    raiz.textContent = '';
    /* El mapa se coloca a su tamaño real y se encoge: así de cerca no sale borroso. */
    this.m = { ancho: raiz.clientWidth, alto: raiz.clientHeight, mapa: ANCHO_MAPA[calidad] / (window.devicePixelRatio || 1) };
    this.mundo = nodo('mundo', raiz);
    this.mundo.style.width = `${this.m.mapa}px`;
    this.mundo.style.height = `${this.m.mapa / PROPORCION}px`;
    this.mundo.style.backgroundImage = `url(${imagen(`mapa-${calidad}`)})`;
    this.poner(fichas);
    this.camara = entero(this.m);
    this.mundo.style.transform = aTransform(this.camara);
  }

  /** Espera a que el mapa y los personajes estén descargados y listos para pintar. */
  static cargar(calidad: Calidad, personajes: string[]): Promise<unknown> {
    const urls = [imagen(`mapa-${calidad}`), ...personajes];
    return Promise.all(urls.map((u) => new Promise((listo, falla) => {
      const i = new Image();
      /* Descargada no es decodificada: si se puede, se espera a las dos cosas. */
      i.onload = () => {
        if (typeof i.decode === 'function') i.decode().then(listo, listo);
        else listo(undefined);
      };
      i.onerror = () => falla(new Error(`No se ha podido cargar ${u.slice(0, 80)}`));
      i.src = u;
    })));
  }

  private get altoFicha() { return (PERSONAJE.alto * this.m.mapa) / PROPORCION; }

  /** Punto de una casilla en el mapa sin encoger, en píxeles. */
  private xy(casilla: number) {
    const c = PUEBLO[casilla];
    return { x: c.x * this.m.mapa, y: (c.y * this.m.mapa) / PROPORCION, tam: c.tam };
  }

  private lugar(casilla: number, h = { s: 1, x: 0, y: 0 }): string {
    const c = this.xy(casilla);
    return `translate(${(c.x + h.x * this.m.mapa).toFixed(1)}px,${(c.y + h.y * this.m.mapa).toFixed(1)}px) scale(${(c.tam * h.s).toFixed(3)})`;
  }

  private altura(casilla: number) { return Math.round(PUEBLO[casilla].y * 1000) * 10; }

  /* Reparte a los de cada casilla y dice quién cambia de sitio. */
  private repartir(): { id: string; f: Ficha; de: string }[] {
    const porCasilla: Record<number, string[]> = {};
    this.fichas.forEach((f, id) => { (porCasilla[f.casilla] = porCasilla[f.casilla] || []).push(id); });
    const movidos: { id: string; f: Ficha; de: string }[] = [];
    for (const k of Object.keys(porCasilla)) {
      const ids = porCasilla[+k]!;
      const h = huecos(ids.length);
      ids.forEach((id, i) => {
        const f = this.fichas.get(id)!;
        const a = this.lugar(f.casilla, h[i]);
        ({ x: f.dx, y: f.dy, s: f.s } = h[i]!);
        f.caja.style.zIndex = String(this.altura(f.casilla) + 8 - Math.min(8, Math.round(-h[i]!.y * 250)));
        if (a === f.sitio) return;
        if (f.sitio) movidos.push({ id, f, de: f.sitio });
        f.sitio = f.caja.style.transform = a;
      });
    }
    return movidos;
  }

  private deslizar(movidos: { f: Ficha; de: string }[]) {
    return Promise.all(movidos.map(({ f, de }) => this.animar(f.caja, [{ transform: de }, { transform: f.sitio }], { duration: 300, easing: 'ease-out' })));
  }

  /** Entran, salen y se recolocan sin volver a montar el mapa. */
  poner(fichas: EnMapa[]) {
    const quedan = new Set(fichas.map((f) => f.id));
    this.fichas.forEach((f, id) => {
      if (quedan.has(id)) return;
      this.mundo.removeChild(f.caja);
      this.fichas.delete(id);
    });
    const ancho = PERSONAJE.ancho * this.m.mapa;
    const alto = this.altoFicha;
    for (const p of fichas) {
      let f = this.fichas.get(p.id);
      if (!f) {
        const caja = nodo('ficha', this.mundo);
        nodo('sombra', caja).style.cssText = `width:${ancho * 0.42}px;height:${alto * 0.12}px;left:${-ancho * 0.21}px;top:${-alto * 0.06}px`;
        const salto = nodo('salto', caja);
        salto.style.cssText = `width:${ancho}px;height:${alto}px;left:${-ancho / 2}px;top:${-alto * PERSONAJE.pies}px`;
        nodo('flecha', caja).style.cssText = `width:${ancho * 0.44}px;height:${ancho * 0.34}px;left:${-ancho * 0.22}px;top:${-alto * 0.92 - ancho * 0.2}px`;
        f = { casilla: p.casilla, img: '', caja, salto, sitio: '', dx: 0, dy: 0, s: 1 };
        this.fichas.set(p.id, f);
      }
      if (f.img !== p.img) f.salto.style.backgroundImage = `url(${(f.img = p.img)})`;
      if (this.andando.indexOf(p.id) < 0) f.casilla = p.casilla;
    }
    const movidos = this.repartir().filter((x) => this.andando.indexOf(x.id) < 0);
    if (movidos.length && this.camara) void this.deslizar(movidos);
  }

  /** El número del bingo de cada casilla (0: sin número). */
  numeros(numeros: number[]) {
    if (this.numerados.length) return;
    const lado = 0.019 * this.m.mapa;
    numeros.forEach((n, casilla) => {
      if (!n) return;
      const c = this.xy(casilla);
      const e = nodo('num', this.mundo);
      e.textContent = String(n);
      e.style.cssText = `width:${lado}px;height:${lado}px;line-height:${lado * 0.8}px;font-size:${lado * 0.62}px;border-width:${lado * 0.09}px;`
        + `z-index:${this.altura(casilla) + 9};transform:translate(${(c.x - lado / 2).toFixed(1)}px,${(c.y + 0.006 * this.m.mapa).toFixed(1)}px) scale(${c.tam})`;
      this.numerados.push(e);
    });
  }

  /** La copa, dorada sobre su casilla y con un brillo en el suelo. */
  copa(casilla: number) {
    if (casilla === this.copaEn) return;
    this.copaEn = casilla;
    const ancho = 0.04 * this.m.mapa, brillo = 0.085 * this.m.mapa;
    if (!this.trofeo) {
      this.halo = nodo('halo', this.mundo);
      nodo('brillo', this.halo);
      this.halo.style.cssText = `width:${brillo}px;height:${brillo * 0.5}px`;
      this.trofeo = nodo('copa-mapa', this.mundo);
      this.trofeo.style.cssText = `width:${ancho}px;height:${ancho * 1.1}px`;
      nodo('trofeo', this.trofeo);
    }
    const c = this.xy(casilla);
    this.halo!.style.zIndex = String(this.altura(casilla) - 1);
    this.halo!.style.transform = `translate(${(c.x - brillo / 2).toFixed(1)}px,${(c.y - brillo * 0.25).toFixed(1)}px)`;
    this.trofeo.style.zIndex = '8000';
    this.trofeo.style.transform = `translate(${(c.x - ancho / 2).toFixed(1)}px,${(c.y - this.altoFicha * c.tam * 0.62 - ancho * 1.1).toFixed(1)}px)`;
  }

  /** Una flecha sobre quien tira. */
  senalar(id: string) {
    this.fichas.forEach((f, k) => { f.caja.className = k === id ? 'ficha activa' : 'ficha'; });
  }

  /** Dónde se ve ahora la cabeza de alguien, en píxeles de la pantalla. */
  punto(id: string): { x: number; y: number } | null {
    const f = this.fichas.get(id);
    if (!f) return null;
    const c = this.xy(f.casilla);
    const x = c.x + f.dx * this.m.mapa, y = c.y + f.dy * this.m.mapa - this.altoFicha * 0.5 * c.tam * f.s;
    return { x: this.camara.x + x * this.camara.escala, y: this.camara.y + y * this.camara.escala };
  }

  private animar(el: Element, fotogramas: Keyframe[], opciones: KeyframeAnimationOptions, alEmpezar?: (cortar: () => void) => void): Promise<void> {
    return new Promise((listo) => {
      const duracion = Number(opciones.duration) / RITMO;
      const a = el.animate(fotogramas, { ...opciones, duration: duracion });
      let reloj = 0;
      const fin = () => {
        clearTimeout(reloj);
        this.cortes.delete(cortar);
        listo();
      };
      /* Los Chrome antiguos no avisan al cancelar: la promesa se resuelve también a mano. */
      const cortar = () => {
        a.cancel();
        fin();
      };
      a.onfinish = a.oncancel = fin;
      /* Con la pestaña oculta no terminan hasta volver: tope de tiempo. */
      reloj = window.setTimeout(cortar, duracion * (opciones.iterations || 1) + 500);
      this.cortes.add(cortar);
      alEmpezar?.(cortar);
    });
  }

  /** Deja todo quieto donde vaya a acabar. */
  cortar() {
    this.andando = [];
    this.cortes.forEach((c) => c());
  }

  private animarCamara(fotogramas: Keyframe[], opciones: KeyframeAnimationOptions) {
    return this.animar(this.mundo, fotogramas, opciones, (cortar) => { this.cortarCamara = cortar; });
  }

  private async llevarCamara(a: Encuadre, ms: number) {
    const de = aTransform(this.camara);
    this.cortarCamara();
    this.camara = a;
    this.mundo.style.transform = aTransform(a);
    if (de !== aTransform(a)) await this.animarCamara([{ transform: de }, { transform: aTransform(a) }], { duration: ms, easing: 'ease-in-out' });
  }

  private sobre(casilla: number) {
    return cerca(this.m, PUEBLO[casilla].x, PUEBLO[casilla].y);
  }

  irA(casilla: number, ms = 900) {
    this.enfocada = casilla;
    return this.llevarCamara(this.sobre(casilla), ms);
  }

  acercar(id: string, ms = 900) {
    const f = this.fichas.get(id);
    return f ? this.irA(f.casilla, ms) : Promise.resolve();
  }

  alejar(ms = 1000) {
    this.enfocada = -1;
    return this.llevarCamara(entero(this.m), ms);
  }

  /** Al girar la tablet o cambiar la ventana. */
  medir() {
    /* La animación en marcha usa las medidas viejas y taparía el encuadre nuevo. */
    this.cortarCamara();
    this.m.ancho = this.raiz.clientWidth;
    this.m.alto = this.raiz.clientHeight;
    this.camara = this.enfocada >= 0 ? this.sobre(this.enfocada) : entero(this.m);
    this.mundo.style.transform = aTransform(this.camara);
  }

  /** Anda casilla a casilla, hacia atrás si `casillas` es negativo, con la cámara detrás. */
  async avanzar(id: string, casillas: number) {
    const f = this.fichas.get(id);
    if (!f || !casillas) return;
    const pasos = Math.abs(casillas), camino: number[] = [];
    for (let n = 0; n <= pasos; n++) camino.push((f.casilla + Math.sign(casillas) * n + PUEBLO.length) % PUEBLO.length);
    const duration = PASO * pasos;
    const camara = camino.map((c) => this.sobre(c));
    const salida = f.sitio;
    f.casilla = camino[pasos]!;
    this.andando.push(id);
    const otros = this.repartir().filter((x) => x.id !== id);
    f.caja.style.zIndex = '7000';
    this.cortarCamara();
    this.enfocada = f.casilla;
    const desde = aTransform(this.camara);
    this.camara = camara[pasos]!;
    this.mundo.style.transform = aTransform(this.camara);
    await Promise.all([
      this.deslizar(otros),
      this.animarCamara(camara.map((c, i) => ({ transform: i ? aTransform(c) : desde })), { duration }),
      this.animar(f.caja, camino.map((c, i) => ({ transform: i === 0 ? salida : i === pasos ? f.sitio : this.lugar(c) })), { duration }),
      this.botar(f, pasos, PASO, 0.24),
    ]);
    this.andando = this.andando.filter((x) => x !== id);
    this.repartir();
  }

  private botar(f: Ficha, veces: number, duration: number, alto: number) {
    return this.animar(f.salto, [
      { transform: 'translateY(0) scale(1.06,.94)', easing: 'ease-out' },
      { transform: `translateY(${(-alto * this.altoFicha).toFixed(1)}px) scale(.97,1.04)`, easing: 'ease-in' },
      { transform: 'translateY(0) scale(1.06,.94)' },
    ], { duration, iterations: veces });
  }

  /** Dos que se cambian el sitio, de un gran salto. */
  async cambiar(a: string, b: string) {
    const fa = this.fichas.get(a), fb = this.fichas.get(b);
    if (!fa || !fb) return;
    const casilla = fa.casilla;
    fa.casilla = fb.casilla;
    fb.casilla = casilla;
    this.andando.push(a, b);
    const movidos = this.repartir();
    await Promise.all([
      this.deslizarLargo(movidos, [a, b]),
      this.botar(fa, 1, 1200, 1.1),
      this.botar(fb, 1, 1200, 0.6),
    ]);
    this.andando = [];
  }

  private deslizarLargo(movidos: { id: string; f: Ficha; de: string }[], quienes: string[]) {
    return Promise.all(movidos.map((x) => this.animar(x.f.caja, [{ transform: x.de }, { transform: x.f.sitio }], { duration: quienes.indexOf(x.id) < 0 ? 300 : 1200, easing: 'ease-in-out' })));
  }
}
