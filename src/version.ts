/* Los pone vite.config.ts al compilar: la versión de release-please y versión + commit. */
declare const __VERSION__: string;
declare const __BUILD__: string;

export const VERSION = __VERSION__;

/** Dirección de una imagen de public/img. Cambia en cada publicación para no usar una vieja guardada. */
/** La dirección de un archivo de public, con la publicación. */
export const conVersion = (ruta: string) => `${ruta}?v=${__BUILD__}`;

export const imagen = (nombre: string) => `img/${nombre}.webp?v=${__BUILD__}`;

/** Con la página ya abierta se ha publicado otra y sus trozos nuevos no están: se recarga, una sola vez. */
async function recargarSiHayOtra() {
  if (import.meta.env.DEV) return;
  try {
    const r = await fetch('version.json', { cache: 'no-store' });
    if (!r.ok) return;
    const { build } = (await r.json()) as { build: string };
    if (!build || build === __BUILD__ || sessionStorage.getItem('party-recargada') === build) return;
    /* Sin poder dejar la marca no se recarga: podría no parar nunca. */
    sessionStorage.setItem('party-recargada', build);
    const url = new URL(location.href);
    url.searchParams.set('v', build);
    location.replace(url.href);
  } catch {
    /* Sin conexión o sin almacenamiento: se sigue como está. */
  }
}

/** Un import() con un segundo intento; si tampoco, mira si hay otra versión publicada. */
export const importar = <T,>(cargar: () => Promise<T>): Promise<T> =>
  cargar().catch(() => cargar()).catch((e) => {
    void recargarSiHayOtra();
    throw e;
  });

/** GitHub Pages puede servir una página guardada: si ya hay otra publicada, la recarga una vez. */
export async function ponerseAlDia() {
  if (import.meta.env.DEV) return;
  try {
    const r = await fetch('version.json', { cache: 'no-store' });
    if (!r.ok) return;
    const { build } = (await r.json()) as { build: string };
    const url = new URL(location.href);
    if (!build || build === __BUILD__ || url.searchParams.get('v') === build) return;
    url.searchParams.set('v', build);
    location.replace(url.href);
  } catch {
    /* Sin conexión se sigue con la que hay. */
  }
}
