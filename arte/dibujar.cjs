/* Dibuja el mapa y los personajes con three.js en un navegador sin ventana.
 *
 *   npm run arte                      escribe en public/img
 *   npm run arte -- /tmp/arte-prueba  escribe en otra carpeta
 *
 * Necesita Playwright instalado aparte, no es una dependencia del proyecto:
 *   npm install -g playwright && playwright install chromium
 *
 * Al final imprime las casillas para copiarlas en src/tablero/pueblo.ts. */
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { execSync } = require('node:child_process');

/* Node no busca por sí solo en los paquetes globales. */
function playwright() {
  try {
    return require('playwright');
  } catch {
    return require(path.join(execSync('npm root -g').toString().trim(), 'playwright'));
  }
}

const RAIZ = path.join(__dirname, '..');
const DESTINO = path.resolve(process.argv[2] ?? path.join(RAIZ, 'public/img'));
const PERSONAJES = ['reina', 'pirata', 'hortelana', 'mago', 'bruja', 'marinero'];
const TIPOS = { nada: 'vacia', pierde: 'pierdes' };

const servidor = http.createServer((pide, responde) => {
  const archivo = path.join(RAIZ, decodeURIComponent(pide.url.split('?')[0]));
  fs.readFile(archivo, (error, datos) => {
    const tipo = archivo.endsWith('.js') ? 'text/javascript' : archivo.endsWith('.html') ? 'text/html' : 'application/octet-stream';
    responde.writeHead(error ? 404 : 200, { 'content-type': tipo });
    responde.end(datos);
  });
});

function guardar(imagenes) {
  for (const [nombre, datos] of Object.entries(imagenes)) {
    const archivo = path.join(DESTINO, `${nombre}.webp`);
    fs.writeFileSync(archivo, Buffer.from(datos, 'base64'));
    console.log(`${archivo} (${Math.round(fs.statSync(archivo).size / 1024)} KB)`);
  }
}

async function dibujar() {
  await new Promise((listo) => servidor.listen(0, '127.0.0.1', listo));
  /* Sin tarjeta gráfica: que pinte por software. */
  const navegador = await playwright().chromium.launch({
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
  });
  try {
    const pagina = await navegador.newPage();
    const fallos = [];
    pagina.on('pageerror', (e) => fallos.push(e.message));
    await pagina.goto(`http://127.0.0.1:${servidor.address().port}/arte/lienzo.html`);
    await pagina.waitForFunction('window.listo', null, { timeout: 60000 }).catch((e) => {
      throw new Error(fallos.join('\n') || e.message);
    });
    if (await pagina.evaluate('window.sinLetra')) {
      throw new Error('No se ha podido descargar la letra Titan One: hace falta conexión.');
    }

    fs.mkdirSync(DESTINO, { recursive: true });
    const { imagenes, casillas } = await pagina.evaluate(() => window.mapa());
    guardar(imagenes);
    guardar(await pagina.evaluate((n) => window.personajes(n), PERSONAJES));

    console.log('\nCasillas para src/tablero/pueblo.ts:');
    for (const c of casillas) {
      console.log(`  { tipo: '${TIPOS[c.tipo] ?? c.tipo}', x: ${c.x}, y: ${c.y}, tam: ${c.tam} },`);
    }
  } finally {
    await navegador.close();
    servidor.close();
  }
}

dibujar().catch((e) => {
  console.error(e.message);
  servidor.close();
  process.exitCode = 1;
});
