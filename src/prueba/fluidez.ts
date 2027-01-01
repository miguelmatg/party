/* Mide la fluidez con lo que tarda cada imagen en salir. */
export interface Resultado {
  /** Imágenes por segundo de media. */
  media: number;
  /** Parte de las imágenes que llegan tarde, de 0 a 100. */
  tirones: number;
  /** La espera más larga, en milisegundos. */
  peor: number;
}

export function resumir(tiempos: number[]): Resultado {
  if (!tiempos.length) return { media: 0, tirones: 0, peor: 0 };
  const total = tiempos.reduce((a, b) => a + b, 0);
  /* A 60 por segundo toca cada 16,7 ms: por encima de 25 se ha saltado al menos una. */
  const tarde = tiempos.filter((t) => t > 25).length;
  return {
    media: Math.round((1000 * tiempos.length) / total),
    tirones: Math.round((100 * tarde) / tiempos.length),
    peor: Math.round(Math.max(...tiempos)),
  };
}

export function veredicto(r: Resultado): 'Va fluido' | 'Va justo' | 'Va lento' {
  if (r.media >= 50 && r.tirones <= 8) return 'Va fluido';
  if (r.media >= 28) return 'Va justo';
  return 'Va lento';
}

/** Empieza a contar. Al llamar a lo que devuelve, para y entrega los tiempos. */
export function cronometrar(): () => number[] {
  const tiempos: number[] = [];
  let antes = 0;
  let id = requestAnimationFrame(function mirar(ahora) {
    if (antes) tiempos.push(ahora - antes);
    antes = ahora;
    id = requestAnimationFrame(mirar);
  });
  /* Con la página tapada no hay imágenes: ese hueco no es un tirón. */
  const olvidar = () => { antes = 0; };
  document.addEventListener('visibilitychange', olvidar);
  return () => {
    cancelAnimationFrame(id);
    document.removeEventListener('visibilitychange', olvidar);
    return tiempos;
  };
}
