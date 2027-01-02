/* «La menos pensada»: elige puertas, recarga a medias y confirma. Vale con ayuda (el dado) y sin ella. */
module.exports = async function menos(p, { practica, aMedias }) {
  const puerta = (n) => p.getByRole('button', { name: new RegExp(`^Puerta ${n}`) });
  await puerta('roja').waitFor();
  if (practica) {
    const otra = p.getByRole('button', { name: 'Otra vez', exact: true });
    if (await otra.isVisible()) await otra.click();
    await puerta('azul').click();
    await otra.waitFor();
    return;
  }
  const listo = p.getByRole('button', { name: '¡Listo!', exact: true });
  const puestas = p.locator('.mn-puesta');
  await puerta('roja').click();
  await puerta('azul').click();
  if (aMedias) {
    await aMedias();
    await puestas.nth(1).waitFor();
    if (await puestas.count() !== 2) throw new Error('Al recargar se han perdido las puertas elegidas');
  }
  /* Si se ha agotado el tiempo, lo que faltaba ya se ha rellenado. */
  for (const n of ['verde', 'roja', 'azul']) if (await puerta(n).isEnabled()) await puerta(n).click();
  if (await listo.isVisible()) await listo.click();
  /* Si era el último, el móvil ya está en el resultado, que también manda mirar la pantalla. */
  await p.getByText('Mira la pantalla').or(p.locator('.puntos')).first().waitFor();
};
