/* «Laberinto»: arrastra el queso por el centro del camino, que el tablero lleva apuntado. */
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

module.exports = async function laberinto(p, { practica, aMedias }) {
  const mesa = p.locator('.la-mesa');
  /* Del queso (en la última bandera) a la casilla `hasta` del camino, con un solo dedo. */
  const arrastra = async (hasta) => {
    await mesa.scrollIntoViewIfNeeded();
    const camino = (await mesa.getAttribute('data-camino')).split(' ').map((c) => c.split(',').map(Number));
    const bandera = Number(await mesa.getAttribute('data-bandera'));
    const { x, y, width } = await mesa.boundingBox();
    const u = width / (await mesa.evaluate((e) => e.querySelector('svg').viewBox.baseVal.width));
    const en = (i) => [x + (camino[i][0] + 0.6) * u, y + (camino[i][1] + 0.6) * u];
    await p.mouse.move(...en(bandera));
    await p.mouse.down();
    for (let i = bandera + 1; i <= Math.min(hasta, camino.length - 1); i++) await p.mouse.move(...en(i), { steps: 4 });
    await p.mouse.up();
    await espera(150);
  };
  await mesa.waitFor();
  await espera(300);
  if (!practica && aMedias) {
    await arrastra(5);
    const antes = await mesa.getAttribute('data-bandera');
    await aMedias();
    await mesa.waitFor();
    await espera(300);
    const despues = await mesa.getAttribute('data-bandera');
    if (antes !== despues) throw new Error(`Al recargar se ha perdido la bandera: ${antes} y ${despues}`);
  }
  await arrastra(99);
  /* Si es el último en acabar, puede verse ya el resultado. */
  await p.locator('.la-final').waitFor({ timeout: 5000 }).catch(async (e) => { if (await mesa.count()) throw e; });
};
