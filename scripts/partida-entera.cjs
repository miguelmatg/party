/*
 * Una partida entera de tres juegos con una pantalla y tres móviles, con lo que suele pasar: un
 * máster que cambia de nombre, dobles toques, un móvil que recarga a mitad del juego, la pantalla que
 * se recarga y un máster que se va.
 *
 *   node scripts/partida-entera.cjs
 *
 * Necesita Playwright instalado aparte, como `npm run arte`. Compila él solo y deja las capturas de
 * cada fase en /tmp/party-capturas/.
 */
const { spawn, execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const net = require('node:net');
const { chromium } = require('playwright');

const RAIZ = path.join(__dirname, '..');
const CAPTURAS = '/tmp/party-capturas';
const procesos = [];
const errores = [];

const arrancar = (orden, args) => {
  const p = spawn(orden, args, { cwd: RAIZ, detached: true, stdio: 'ignore' });
  procesos.push(p);
};
const parar = () => procesos.forEach((p) => { try { process.kill(-p.pid); } catch { /* ya parado */ } });
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
/* Recién cambiada la pantalla, los botones de abajo del móvil no hacen caso (Mando.tsx). */
const asentar = () => espera(850);
const comprueba = (si, que) => { if (!si) throw new Error(que); };
async function responde(url) {
  for (let i = 0; i < 150; i++) {
    try { await fetch(url); return; } catch { await espera(200); }
  }
  throw new Error(`No responde ${url}`);
}

/* El puerto pedido o, si ya lo usa otro, el siguiente libre. */
const libre = (puerto) => new Promise((r) => {
  const s = net.createServer().once('error', () => r(libre(puerto + 1))).once('listening', () => s.close(() => r(puerto)));
  s.listen(puerto);
});

async function main() {
  const inicio = Date.now();
  const paso = (t) => console.log(`${((Date.now() - inicio) / 1000).toFixed(1).padStart(5)} s  ${t}`);
  fs.rmSync(CAPTURAS, { recursive: true, force: true });
  fs.mkdirSync(CAPTURAS, { recursive: true });
  execFileSync('npx', ['vite', 'build'], { cwd: RAIZ, stdio: 'ignore' });
  const puerto = await libre(4192), puertoSala = await libre(9000);
  const WEB = `http://localhost:${puerto}/`;
  arrancar('npx', ['vite', 'preview', '--port', String(puerto), '--strictPort']);
  arrancar('npx', ['-y', '-p', 'peer@1', 'peerjs', '--port', String(puertoSala), '--host', '127.0.0.1']);
  await responde(WEB);
  await responde(`http://127.0.0.1:${puertoSala}/`);
  paso(`web en ${puerto}, salas en ${puertoSala}`);

  const navegador = await chromium.launch({ args: ['--disable-features=WebRtcHideLocalIpsWithMdns'] });
  async function abrir(nombre, viewport, movil) {
    const contexto = await navegador.newContext({ viewport, hasTouch: movil, isMobile: movil, locale: 'es-ES' });
    await contexto.addInitScript((port) => { globalThis.SALA_PEER = { host: '127.0.0.1', port, path: '/', secure: false, config: { iceServers: [] } }; }, puertoSala);
    const p = await contexto.newPage();
    p.setDefaultTimeout(15000);
    p.on('pageerror', (e) => errores.push(`${nombre}: ${e.message}`));
    p.on('console', (m) => { if (m.type() === 'error') errores.push(`${nombre}: ${m.text()}`); });
    return p;
  }
  const foto = (p, nombre) => p.screenshot({ path: `${CAPTURAS}/${nombre}.png` });
  const boton = (p, nombre) => p.getByRole('button', { name: nombre, exact: true });
  const ve = (p, texto) => p.getByText(texto).first().waitFor();

  const tele = await abrir('pantalla', { width: 1280, height: 720 }, false);
  /* La pantalla en otros tamaños, para mirar que se lee. */
  async function tamanos(nombre) {
    for (const [ancho, alto] of [[960, 540], [1920, 1080], [800, 1280]]) {
      await tele.setViewportSize({ width: ancho, height: alto });
      await espera(150);
      await foto(tele, `${nombre}-${ancho}x${alto}`);
    }
    await tele.setViewportSize({ width: 1280, height: 720 });
  }

  await tele.goto(WEB);
  await foto(tele, '01-inicio');
  await tele.getByRole('button', { name: 'Esta es la pantalla' }).click();
  await tele.locator('.codigo').waitFor();
  const codigo = (await tele.locator('.codigo').textContent()).trim();
  await tele.locator('.aviso').waitFor({ state: 'detached' });
  paso(`sala ${codigo}`);

  const moviles = [];
  for (const [nombre, personaje] of [['Ana', null], ['Luis', 'Pirata'], ['Mar', 'Reina']]) {
    const m = await abrir(nombre, { width: 375, height: 720 }, true);
    await m.goto(`${WEB}?sala=${codigo}`);
    await m.getByPlaceholder('Tu nombre').fill(nombre);
    if (!moviles.length) await foto(m, '02-movil-nombre');
    await boton(m, 'Elegir personaje').click();
    await m.getByRole('button', { name: 'Elegir uno hecho' }).click();
    await m.getByRole('button', { name: personaje || 'Al azar' }).click();
    await boton(m, 'Entrar').waitFor();
    if (!moviles.length) await foto(m, '03-movil-entrar');
    await boton(m, 'Entrar').click();
    await tele.locator('.persona b', { hasText: nombre }).waitFor();
    moviles.push(m);
  }
  const [ana, luis, mar] = moviles;
  await espera(900);
  await foto(tele, '04-sala');
  await tamanos('04-sala');
  await foto(ana, '05-movil-master');
  await foto(luis, '06-movil-espera');
  await ana.locator('.lista li', { hasText: 'Mar' }).getByRole('button', { name: 'Sin ayudas' }).click();
  await ve(mar, 'Juegas con ayudas.');
  paso('tres dentro');

  /* Cada móvil para el reloj cuando le parece. */
  const pararTodos = async (quienes, cada = 500) => {
    for (const m of quienes) {
      await espera(cada);
      await m.locator('.ep-boton').dispatchEvent('pointerdown');
    }
  };
  const listos = async (quienes) => { for (const m of quienes) await boton(m, 'Listo').click(); };

  /* El máster cambia de nombre sin salir de la sala ni perder el mando. */
  await boton(ana, 'Cambiar').click();
  await ana.getByPlaceholder('Tu nombre').fill('Ana Mari');
  await foto(ana, '06-movil-cambiar');
  comprueba(await tele.locator('.persona.fuera').count() === 0, 'Al cambiar se ha desconectado');
  await boton(ana, 'Guardar').click();
  await tele.locator('.persona b', { hasText: 'Ana Mari' }).waitFor();
  await ve(ana, 'Mandas tú, Ana Mari');
  await ve(tele, 'Ana Mari empieza desde su móvil.');
  paso('el máster ha cambiado de nombre');

  /* Doble toque en «Empezar»: el segundo cae en «Empezar ya» y no se salta la prueba. */
  await boton(ana, 'Empezar').click();
  await boton(ana, 'Empezar ya').click();
  await tele.locator('.prueba .ep-demo').waitFor();
  await asentar();
  comprueba(await tele.locator('.prueba').count() === 1, 'El doble toque en «Empezar» se ha saltado la prueba');
  await boton(luis, 'Probar').dispatchEvent('pointerdown');
  await foto(luis, '08-movil-prueba-corriendo');
  await espera(1200);
  await boton(luis, '¡Para!').dispatchEvent('pointerdown');
  await ve(luis, 'Te faltaron');
  await boton(ana, 'Listo').click();
  await tele.locator('.persona.hecho').waitFor();
  await foto(tele, '07-prueba');
  await tamanos('07-prueba');
  await foto(ana, '08-movil-prueba-listo');
  await foto(mar, '08-movil-prueba-ayudas');
  await listos([luis, mar]);
  await tele.locator('.cuenta').waitFor();
  await foto(tele, '09-cuenta');
  await foto(ana, '09-movil-cuenta');
  await tele.locator('.juego').waitFor();
  await ana.locator('.ep-boton').waitFor();
  await espera(600);
  await foto(ana, '11-movil-juego');
  await pararTodos([ana]);
  await tele.locator('.persona.hecho').waitFor();
  await foto(tele, '10-juego');
  await foto(ana, '11-movil-juego-parado');
  await pararTodos([luis, mar]);
  await tele.locator('.resultado').waitFor();
  await espera(2600);
  await foto(tele, '12-resultado');
  await tamanos('12-resultado');
  await foto(ana, '13-movil-resultado');
  await foto(luis, '13-movil-resultado-otro');
  paso('juego 1');

  await boton(ana, 'Seguir').click();
  await tele.locator('.prueba .ep-demo').waitFor();
  await asentar();
  await boton(ana, 'Listo').click();
  await tele.reload();
  await tele.locator('.prueba .ep-demo').waitFor();
  await tele.locator('.persona.fuera').first().waitFor({ state: 'detached', timeout: 30000 });
  await tele.waitForFunction(() => !document.querySelector('.persona.fuera') && document.querySelectorAll('.persona').length === 3, null, { timeout: 30000 });
  await foto(tele, '14-prueba-tras-recargar');
  paso('pantalla recargada');
  await listos(moviles);
  await tele.locator('.juego').waitFor();
  await luis.locator('.ep-boton').waitFor();
  const reloj = () => luis.evaluate(() => Object.keys(localStorage).filter((k) => k.indexOf('party-reloj-') === 0).map((k) => `${k} ${localStorage.getItem(k)}`).join());
  await espera(1500);
  const antes = await reloj();
  comprueba(antes, 'No se ha guardado cuándo arrancó el reloj');
  await luis.reload();
  await luis.locator('.ep-boton').waitFor();
  const marca = (await luis.locator('.ep-marca').textContent()).trim();
  comprueba(await reloj() === antes && (marca === '?' || parseFloat(marca.replace(',', '.')) >= 1.5), `El reloj ha vuelto a empezar: ${marca}`);
  await foto(luis, '15-movil-tras-recargar');
  await pararTodos(moviles);
  await tele.locator('.resultado').waitFor();
  paso('juego 2, con un móvil recargado');

  await asentar();
  await boton(ana, 'Seguir').click();
  await tele.locator('.prueba .ep-demo').waitFor();
  await ana.close({ runBeforeUnload: true });
  await boton(luis, 'Empezar ya').waitFor({ timeout: 30000 });
  await foto(luis, '16-movil-nuevo-master');
  await tele.locator('.persona.fuera').waitFor();
  await foto(tele, '16-master-fuera');
  paso('el máster se ha ido y manda Luis');
  await listos([luis, mar]);
  await tele.locator('.juego').waitFor();
  await luis.locator('.ep-boton').waitFor();
  await pararTodos([luis, mar]);
  await tele.locator('.resultado').waitFor();
  /* Doble toque en el último «Seguir»: el segundo cae en «Otra partida» y el podio se queda. */
  await asentar();
  await boton(luis, 'Seguir').click();
  await boton(luis, 'Otra partida').click();
  await tele.locator('.final').waitFor();
  await asentar();
  comprueba(await tele.locator('.final').count() === 1, 'El doble toque en «Seguir» se ha saltado el podio');
  await espera(600);
  await foto(tele, '17-final');
  await tamanos('17-final');
  await foto(luis, '18-movil-final');
  await boton(luis, 'Otra partida').click();
  await tele.locator('.sala').waitFor();
  await boton(mar, 'Cambiar').waitFor();
  paso('final y otra partida');

  await tele.keyboard.press('ArrowRight');
  await tele.keyboard.press('Enter');
  await tele.locator('.confirma').waitFor();
  await foto(tele, '19-cerrar');
  await tele.keyboard.press('ArrowRight');
  await tele.keyboard.press('Enter');
  await ve(mar, 'Se ha cerrado la sala');
  await foto(mar, '20-movil-cerrada');
  paso('sala cerrada con el teclado');

  await navegador.close();
  if (errores.length) console.log(`Errores de página:\n${errores.join('\n')}`);
}

main().then(() => { parar(); console.log('Bien'); }, (e) => {
  parar();
  console.error(errores.join('\n'));
  console.error(e);
  process.exit(1);
});
