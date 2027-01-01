/* «Frena»: se pisa el freno un momento después de arrancar, lejos del borde. */
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

module.exports = async (p, { practica, aMedias } = {}) => {
  const boton = p.locator('.fr-boton');
  const enMarcha = p.locator('.fr-boton.fr-listo', { hasText: '¡Frena!' });
  const frenar = async () => {
    await espera(900);
    /* Si ya se ha caído, el botón está apagado y el toque no cuenta. */
    await boton.dispatchEvent('pointerdown', { isPrimary: true });
  };
  if (practica) {
    await p.getByRole('button', { name: /^(Arrancar|Otra vez)$/ }).click();
    await enMarcha.waitFor();
    await frenar();
    await p.locator('.fr-dicho').waitFor({ timeout: 15000 });
    return;
  }
  const fin = p.locator('.fr-movil.fr-fin');
  const limite = Date.now() + 45000;
  while (!(await fin.count()) && !(await p.locator('.puntos').isVisible())) {
    if (Date.now() > limite) throw new Error('«Frena» no se acaba');
    if (await enMarcha.count()) {
      await frenar();
      await p.locator('.fr-dicho, .puntos').first().waitFor({ timeout: 15000 });
      if (aMedias) {
        const llevo = () => p.locator('.fr-tres li').first().textContent();
        const antes = await llevo();
        await aMedias();
        await p.locator('.fr-movil').waitFor();
        if (await llevo() !== antes) throw new Error(`Al recargar ha cambiado el primer intento: ${antes}`);
        aMedias = null;
      }
    }
    await espera(100);
  }
};
