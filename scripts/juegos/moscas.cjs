/* «Moscas»: aplasta las que van saliendo, sin tocar a las abejas. */
module.exports = async function moscas(p, { practica, aMedias }) {
  const cuenta = p.locator('.mo-cuenta').first();
  const llevo = async () => Number(await cuenta.textContent());
  const fin = p.locator('.mo-cartel p, .puntos').first();
  /* Toca la primera mosca posada, si la hay. */
  const golpea = async () => {
    const c = await p.evaluate(() => {
      const m = document.querySelector('.mo-mosca');
      if (!m) return null;
      const r = m.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    });
    if (c) await p.mouse.click(c.x, c.y);
  };
  const hasta = async (si) => {
    const limite = Date.now() + 30000;
    while (!(await si())) {
      if (Date.now() > limite) throw new Error('Moscas: no avanza');
      await golpea();
      await p.waitForTimeout(100);
    }
  };
  if (practica) await p.getByRole('button', { name: 'Probar', exact: true }).click();
  await hasta(async () => (await llevo()) >= 2);
  if (practica) return;
  if (aMedias) {
    const antes = await llevo();
    await aMedias();
    await cuenta.waitFor();
    if ((await llevo()) < antes) throw new Error('Moscas: al recargar se han perdido las moscas');
  }
  await hasta(() => fin.isVisible());
};
