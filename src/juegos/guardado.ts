/* Lo que un juego recuerda de la partida en curso, para que recargar no regale otra oportunidad. */
/* No usa comun.ts: arrastra version.ts, que solo existe compilado con Vite y no se podría probar. */

const PREFIJO = 'party-partida-';

/**
 * Lo guardado para esta partida, o `nuevo()` si no había nada (y se guarda). Borra lo de partidas
 * anteriores. Sin partida (la práctica) no guarda nada.
 */
export function recordado<T>(partida: string, nuevo: () => T): { valor: T; cambiar(v: T): void } {
  const clave = PREFIJO + partida;
  let antes: T | null = null;
  if (partida) {
    try {
      for (let i = localStorage.length - 1; i >= 0; i--) {
        const k = localStorage.key(i);
        if (k && k.indexOf(PREFIJO) === 0 && k !== clave) localStorage.removeItem(k);
      }
      antes = JSON.parse(localStorage.getItem(clave) || 'null') as T | null;
    } catch { /* sin almacenamiento (navegación privada): no se recuerda */ }
  }
  const dato = {
    valor: antes ?? nuevo(),
    cambiar(v: T) {
      dato.valor = v;
      if (!partida) return;
      try { localStorage.setItem(clave, JSON.stringify(v)); } catch { /* sin sitio o sin permiso */ }
    },
  };
  if (antes === null) dato.cambiar(dato.valor);
  return dato;
}
