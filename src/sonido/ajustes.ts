/* El volumen: lo que se guarda, lo que suena y lo que pide el máster. Puro. */
export type Nivel = 0 | 1 | 2;
export interface Ajustes { musica: Nivel; efectos: Nivel }
/** `mudo`: el botón de la pantalla, que apaga todo sin olvidar los niveles. */
export interface Guardado extends Ajustes { mudo: boolean }

const nivel = (v: unknown): v is Nivel => v === 0 || v === 1 || v === 2;

/** Los niveles de un mensaje, o null si no valen. */
export function pedido(v: unknown): Ajustes | null {
  const a = v as Partial<Ajustes> | null;
  return a && nivel(a.musica) && nivel(a.efectos) ? { musica: a.musica, efectos: a.efectos } : null;
}

export function limpiar(v: unknown): Guardado {
  return { ...(pedido(v) ?? { musica: 2, efectos: 2 }), mudo: !!(v as Guardado | null)?.mudo };
}

/** Lo que queda tras un mensaje del móvil. Mudo, el móvil lo ve todo apagado: lo que no sube se conserva. */
export function elegir(g: Guardado, v: Ajustes): Guardado {
  if (!g.mudo) return { ...v, mudo: false };
  return v.musica || v.efectos ? { musica: v.musica || g.musica, efectos: v.efectos || g.efectos, mudo: false } : g;
}

export const efectivo = (g: Guardado): Ajustes => (g.mudo ? { musica: 0, efectos: 0 } : { musica: g.musica, efectos: g.efectos });

export const apagado = (g: Guardado) => g.mudo || (!g.musica && !g.efectos);

/** Apagar o encender todo. Con los dos niveles a cero, encender los pone normales. */
export function alternar(g: Guardado): Guardado {
  if (!apagado(g)) return { ...g, mudo: true };
  return g.musica || g.efectos ? { ...g, mudo: false } : { musica: 2, efectos: 2, mudo: false };
}
