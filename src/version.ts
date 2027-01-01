/* Los pone vite.config.ts al compilar: la versión de release-please y versión + commit. */
declare const __VERSION__: string;
declare const __BUILD__: string;

export const VERSION = __VERSION__;

/** Dirección de una imagen de public/img. Cambia en cada publicación para no usar una vieja guardada. */
export const imagen = (nombre: string) => `img/${nombre}.webp?v=${__BUILD__}`;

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
