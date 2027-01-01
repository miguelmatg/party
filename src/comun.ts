/* Lo que usan la pantalla y los móviles. */
import { useEffect, useState } from 'preact/hooks';
import { DUELOS, JUEGOS } from './juegos/catalogo.ts';
import type { Juego } from './juegos/tipos.ts';
import { importar } from './version.ts';

/* El almacenamiento puede estar apagado (navegación privada): entonces no se recuerda. */
export function leer<T>(clave: string, donde: () => Storage = () => localStorage): T | null {
  try { return JSON.parse(donde().getItem(clave) || 'null') as T | null; } catch { return null; }
}
/** Dice si se ha podido. */
export function guardar(clave: string, valor: unknown, donde: () => Storage = () => localStorage): boolean {
  try {
    if (valor === null) donde().removeItem(clave);
    else donde().setItem(clave, JSON.stringify(valor));
    return true;
  } catch { return false; /* sin sitio o sin permiso */ }
}

/** El id fijo de este aparato: con él la pantalla lo reconoce al volver. */
export function idAparato(): string {
  let id = leer<string>('party-id');
  if (!id) guardar('party-id', (id = `m${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`));
  return id;
}

/** No deja que se apague la pantalla, donde se pueda. */
export function useDespierto() {
  useEffect(() => {
    let vivo = true, cierre: any = null;
    const pedir = () => {
      const w = (navigator as any).wakeLock;
      if (!w || document.visibilityState !== 'visible') return;
      w.request('screen').then((c: any) => { if (vivo) cierre = c; else c.release(); }).catch(() => {});
    };
    pedir();
    document.addEventListener('visibilitychange', pedir);
    return () => {
      vivo = false;
      document.removeEventListener('visibilitychange', pedir);
      cierre?.release().catch(() => {});
    };
  }, []);
}

const TODOS = JUEGOS.concat(DUELOS);
export const ficha = (id: string | undefined) => TODOS.find((j) => j.id === id);

/** Descarga el juego cuando hace falta; si falla la red, lo reintenta. */
export function useJuego(id: string | undefined): Juego<any, any> | null {
  const [cargado, setCargado] = useState<{ id: string; juego: Juego<any, any> } | null>(null);
  useEffect(() => {
    const f = ficha(id);
    if (!f) return;
    let vivo = true, espera = 0;
    const pedir = () => importar(f.cargar).then(
      (juego) => vivo && setCargado({ id: f.id, juego }),
      () => { if (vivo) espera = window.setTimeout(pedir, 3000); },
    );
    pedir();
    return () => { vivo = false; clearTimeout(espera); };
  }, [id]);
  return cargado && cargado.id === id ? cargado.juego : null;
}

/** Ya en la sala se descargan los juegos: si luego se publica otra versión, ya están aquí. */
export function useDescargas() {
  useEffect(() => {
    TODOS.forEach((j) => void importar(j.cargar).catch(() => {}));
  }, []);
}

export const PASO_CUENTA = 800;
export const CUENTA = ['3', '2', '1', '¡Ya!'];

/** 3, 2, 1, ¡Ya! */
export function useCuenta(activa: boolean): string {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!activa) return;
    setN(0);
    const esperas = CUENTA.map((_, i) => window.setTimeout(() => setN(i), i * PASO_CUENTA));
    return () => esperas.forEach(clearTimeout);
  }, [activa]);
  return CUENTA[n]!;
}
