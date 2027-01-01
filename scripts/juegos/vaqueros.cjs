/* «Vaqueros» en el móvil: tocar al salir la campana. */
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

module.exports = async function vaqueros(p, { practica, aMedias }) {
  const escena = p.locator('.vq-escena');
  const senal = p.locator('.vq-senal');
  /* Un momento después de la campana: antes de 100 ms sería adelantarse. */
  const dispara = async () => {
    await espera(200);
    if (await senal.count()) await escena.dispatchEvent('pointerdown', { isPrimary: true });
  };
  await escena.waitFor();
  if (practica) {
    await p.getByRole('button', { name: 'Probar', exact: true }).click();
    await senal.waitFor();
    await dispara();
    await p.locator('.vq-tiempo').waitFor();
    return;
  }
  const limite = Date.now() + 30000;
  let recargar = aMedias;
  while (await p.locator('.vq-movil:not(.vq-fin)').count()) {
    if (Date.now() > limite) throw new Error('Los duelos no se acaban');
    if (await senal.count()) {
      await dispara();
      if (recargar && await p.locator('.vq-tres .vq-bien').count()) {
        const primero = () => p.locator('.vq-tres b').first().textContent();
        const antes = await primero();
        await recargar();
        recargar = null;
        await escena.waitFor();
        if (await primero() !== antes) throw new Error('Al recargar se ha perdido el primer duelo');
      }
    }
    await espera(50);
  }
};
