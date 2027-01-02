/* «El intruso»: se busca el dibujo que no es como los demás, se falla una vez y se acierta. */
module.exports = async function intruso(p, { practica, aMedias }) {
  const listo = p.locator('.in-tabla.in-listo');
  /* El intruso es la única imagen distinta; con `bien` a false, una cualquiera de las otras. */
  const tocar = async (bien) => {
    await listo.waitFor();
    const srcs = await p.locator('.in-casilla img').evaluateAll((l) => l.map((i) => i.src));
    const i = srcs.findIndex((s) => (srcs.filter((x) => x === s).length === 1) === bien);
    await p.locator('.in-casilla').nth(i).click();
  };
  const van = (n) => p.locator('.in-van b', { hasText: String(n) }).waitFor();
  await tocar(true);
  await van(1);
  if (practica) return;
  await tocar(false);
  await p.locator('.in-castigo').waitFor();
  if (aMedias) {
    await aMedias();
    await van(1);
  }
  await tocar(true);
  await van(2);
};
