/* La imagen WebP más pequeña que hay: un píxel. */
const WEBP = 'data:image/webp;base64,UklGRhoAAABXRUJQVlA4TA0AAAAvAAAAEAcQERGIiP4HAA==';

/** Dice si el navegador puede con la página: animaciones propias e imágenes WebP. */
export async function compatible(): Promise<boolean> {
  if (typeof Element.prototype.animate !== 'function') return false;
  return new Promise((listo) => {
    const i = new Image();
    i.onload = () => listo(i.width === 1);
    i.onerror = () => listo(false);
    i.src = WEBP;
  });
}
