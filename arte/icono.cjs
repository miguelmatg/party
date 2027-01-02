/* Saca de arte/icono.svg los iconos de public/.
 *
 *   npm run icono
 *
 * Necesita Playwright instalado aparte, como `npm run arte`. Si está ImageMagick, además comprime. */
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync, execSync } = require('node:child_process');

/* Node no busca por sí solo en los paquetes globales. */
function playwright() {
  try {
    return require('playwright');
  } catch {
    return require(path.join(execSync('npm root -g').toString().trim(), 'playwright'));
  }
}

const PUBLICO = path.join(__dirname, '../public');
const aSangre = fs.readFileSync(path.join(__dirname, 'icono.svg'), 'utf8');
/* El de la pestaña es el mismo, con las esquinas redondeadas. */
const redondeado = aSangre
  .replace(/(<svg[^>]*>)/, '$1\n<clipPath id="e"><rect width="512" height="512" rx="112"/></clipPath>\n<g clip-path="url(#e)">')
  .replace('</svg>', '</g>\n</svg>');

const PNG = [
  ['icono-32.png', 32, redondeado],
  ['apple-touch-icon.png', 180, aSangre],
  ['icono-192.png', 192, aSangre],
  ['icono-512.png', 512, aSangre],
];

async function dibujar() {
  fs.writeFileSync(path.join(PUBLICO, 'icono.svg'), redondeado);
  const navegador = await playwright().chromium.launch();
  try {
    const pagina = await navegador.newPage();
    for (const [nombre, lado, svg] of PNG) {
      await pagina.setViewportSize({ width: lado, height: lado });
      await pagina.setContent(`<style>body{margin:0}svg{display:block;width:${lado}px;height:${lado}px}</style>${svg}`);
      const archivo = path.join(PUBLICO, nombre);
      await pagina.screenshot({ path: archivo, omitBackground: true });
      /* El redondeado no: con paleta perdería el borde suave. */
      if (svg === aSangre) comprimir(archivo);
      console.log(`${archivo} (${Math.round(fs.statSync(archivo).size / 1024)} KB)`);
    }
  } finally {
    await navegador.close();
  }
}

function comprimir(archivo) {
  try {
    execFileSync('convert', [archivo, '-strip', '-dither', 'None', '-colors', '255', `PNG8:${archivo}`]);
  } catch (e) {
    if (e.code !== 'ENOENT') throw e;
  }
}

dibujar().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
