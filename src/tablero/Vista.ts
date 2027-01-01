import { aTransform, cerca, entero, PROPORCION, type Encuadre, type Medidas } from './camara.ts';
import { PUEBLO } from './pueblo.ts';
import { imagen } from '../version.ts';

export type Calidad = 'alta' | 'media' | 'ligera';
/* Ancho en píxeles de cada imagen del mapa (public/img/mapa-*.webp). */
export const ANCHO_MAPA: Record<Calidad, number> = { alta: 3840, media: 2880, ligera: 1920 };

const PASO = 340;
/* Lo que mide el dibujo de un personaje respecto al mapa. */
const PERSONAJE = { ancho: 0.0616, alto: 0.1326, pies: 0.84 };

const esperar = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

function nodo(clase: string, padre: Element): HTMLElement {
  const n = document.createElement('div');
  n.className = clase;
  padre.appendChild(n);
  return n;
}

function animar(
  el: Element,
  fotogramas: Keyframe[],
  opciones: KeyframeAnimationOptions,
  alEmpezar?: (cortar: () => void) => void,
): Promise<void> {
  return new Promise((listo) => {
    const a = el.animate(fotogramas, opciones);
    a.onfinish = a.oncancel = () => listo();
    /* Los Chrome antiguos no avisan al cancelar: la promesa se resuelve también a mano. */
    alEmpezar?.(() => {
      a.cancel();
      listo();
    });
  });
}

/* El alto va en píxeles: animar un translate en % no lo acelera Chromium 63. */
interface Ficha { casilla: number; alto: number; caja: HTMLElement; salto: HTMLElement }

/**
 * El tablero. Cada movimiento se calcula entero antes de empezar y lo ejecuta el navegador
 * moviendo capas ya dibujadas: durante la animación no hay código ni recolocación de la página.
 */
export class Vista {
  private raiz: HTMLElement;
  private mundo: HTMLElement;
  private fichas: Ficha[] = [];
  private m: Medidas;
  private camara: Encuadre;
  private enfocada = -1;
  /** Corta la animación de la cámara que esté en marcha. */
  private cortarCamara = () => {};

  constructor(raiz: HTMLElement, calidad: Calidad, personajes: string[], casillas: number[]) {
    this.raiz = raiz;
    raiz.textContent = '';
    /* El mapa se coloca a su tamaño real y se encoge: así de cerca no sale borroso. */
    this.m = { ancho: raiz.clientWidth, alto: raiz.clientHeight, mapa: ANCHO_MAPA[calidad] / (window.devicePixelRatio || 1) };
    this.mundo = nodo('mundo', raiz);
    this.mundo.style.width = `${this.m.mapa}px`;
    this.mundo.style.height = `${this.m.mapa / PROPORCION}px`;
    this.mundo.style.backgroundImage = `url(${imagen(`mapa-${calidad}`)})`;
    personajes.forEach((p, i) => {
      const caja = nodo('ficha', this.mundo);
      const ancho = PERSONAJE.ancho * this.m.mapa;
      const alto = (PERSONAJE.alto * this.m.mapa) / PROPORCION;
      nodo('sombra', caja).style.cssText = `width:${ancho * 0.42}px;height:${alto * 0.12}px;left:${-ancho * 0.21}px;top:${-alto * 0.06}px`;
      const salto = nodo('salto', caja);
      salto.style.cssText = `width:${ancho}px;height:${alto}px;left:${-ancho / 2}px;top:${-alto * PERSONAJE.pies}px;background-image:url(${imagen(`p-${p}`)})`;
      this.fichas.push({ casilla: casillas[i], alto, caja, salto });
      this.colocar(i);
    });
    this.camara = entero(this.m);
    this.mundo.style.transform = aTransform(this.camara);
  }

  /** Espera a que el mapa y los personajes estén descargados y listos para pintar. */
  static cargar(calidad: Calidad, personajes: string[]): Promise<unknown> {
    const urls = [imagen(`mapa-${calidad}`), ...personajes.map((p) => imagen(`p-${p}`))];
    return Promise.all(urls.map((u) => new Promise((listo, falla) => {
      const i = new Image();
      /* Descargada no es decodificada: si se puede, se espera a las dos cosas. */
      i.onload = () => {
        if (typeof i.decode === 'function') i.decode().then(listo, listo);
        else listo(undefined);
      };
      i.onerror = () => falla(new Error(`No se ha podido cargar ${u}`));
      i.src = u;
    })));
  }

  private sitio(casilla: number): string {
    const c = PUEBLO[casilla];
    return `translate(${(c.x * this.m.mapa).toFixed(1)}px,${((c.y * this.m.mapa) / PROPORCION).toFixed(1)}px) scale(${c.tam})`;
  }

  private colocar(i: number) {
    const f = this.fichas[i];
    f.caja.style.transform = this.sitio(f.casilla);
    f.caja.style.zIndex = String(Math.round(PUEBLO[f.casilla].y * 1000));
  }

  private animarCamara(fotogramas: Keyframe[], opciones: KeyframeAnimationOptions) {
    return animar(this.mundo, fotogramas, opciones, (cortar) => { this.cortarCamara = cortar; });
  }

  private async llevarCamara(a: Encuadre, ms: number) {
    const de = aTransform(this.camara);
    this.camara = a;
    this.mundo.style.transform = aTransform(a);
    await this.animarCamara([{ transform: de }, { transform: aTransform(a) }], { duration: ms, easing: 'ease-in-out' });
  }

  acercar(i: number) {
    this.enfocada = i;
    const c = PUEBLO[this.fichas[i].casilla];
    return this.llevarCamara(cerca(this.m, c.x, c.y), 900);
  }

  alejar() {
    this.enfocada = -1;
    return this.llevarCamara(entero(this.m), 1000);
  }

  /** Al girar la tablet o cambiar la ventana. */
  medir() {
    /* La animación en marcha usa las medidas viejas y taparía el encuadre nuevo. */
    this.cortarCamara();
    this.m.ancho = this.raiz.clientWidth;
    this.m.alto = this.raiz.clientHeight;
    const f = this.fichas[this.enfocada];
    this.camara = f ? cerca(this.m, PUEBLO[f.casilla].x, PUEBLO[f.casilla].y) : entero(this.m);
    this.mundo.style.transform = aTransform(this.camara);
  }

  async avanzar(i: number, casillas: number) {
    const f = this.fichas[i];
    const camino: number[] = [];
    for (let n = 0; n <= casillas; n++) camino.push((f.casilla + n) % PUEBLO.length);
    const duration = PASO * casillas;
    const camara = camino.map((c) => cerca(this.m, PUEBLO[c].x, PUEBLO[c].y));
    f.casilla = camino[casillas];
    this.camara = camara[casillas];
    this.mundo.style.transform = aTransform(this.camara);
    this.colocar(i);
    await Promise.all([
      this.animarCamara(camara.map((c) => ({ transform: aTransform(c) })), { duration }),
      animar(f.caja, camino.map((c) => ({ transform: this.sitio(c) })), { duration }),
      animar(f.salto, [
        { transform: 'translateY(0) scale(1.06,.94)', easing: 'ease-out' },
        { transform: `translateY(${(-0.24 * f.alto).toFixed(1)}px) scale(.97,1.04)`, easing: 'ease-in' },
        { transform: 'translateY(0) scale(1.06,.94)' },
      ], { duration: PASO, iterations: casillas }),
    ]);
    await esperar(250);
  }
}
