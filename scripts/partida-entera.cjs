/*
 * Una partida entera de cinco juegos con una pantalla y tres móviles, con lo que suele pasar: un
 * máster que cambia de nombre, dobles toques, un móvil que recarga a mitad del juego, la pantalla que
 * se recarga y un máster que se va. Después, con alguien nuevo, otra con los juegos que no han salido
 * (se apagan los demás), y en una tercera uno sale desde el menú a mitad de un juego, el máster la
 * termina y al final cierra la sala desde el móvil. Los juegos salen barajados: se juega al que diga
 * el título.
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

const boton = (p, nombre) => p.getByRole('button', { name: nombre, exact: true });
const ve = (p, texto) => p.getByText(texto).first().waitFor();
/* Un trazo con el dedo por el papel, de un punto a otro (de 0 a 1). */
async function trazo(p, [x1, y1], [x2, y2]) {
  const papel = p.locator('.papel canvas');
  await papel.scrollIntoViewIfNeeded();
  const { x, y, width, height } = await papel.boundingBox();
  await p.mouse.move(x + x1 * width, y + y1 * height);
  await p.mouse.down();
  await p.mouse.move(x + x2 * width, y + y2 * height, { steps: 8 });
  await p.mouse.up();
  await espera(150);
}
/* «Eco»: apunta en la página los tambores según se iluminan, como quien mira. */
const MIRAR_TAMBORES = () => {
  window.__tambores = [];
  new MutationObserver((cambios) => {
    const nuevos = new Set(cambios.filter((c) => !/\bec-on\b/.test(c.oldValue || '') && c.target.classList.contains('ec-on')).map((c) => c.target));
    nuevos.forEach((t) => window.__tambores.push(t.getAttribute('aria-label')));
  }).observe(document, { subtree: true, attributes: true, attributeFilter: ['class'], attributeOldValue: true });
};

/*
 * Una función por juego: juega una vez en el móvil `p` con lo que se ve. `practica`: es la prueba.
 * `aMedias`: se llama una vez con algo ya hecho y guardado, para recargar ahí. `todos`: los móviles
 * que juegan a la vez.
 */
const JUGAR = {
  'En punto': async function enPunto(p, { practica, aMedias }) {
    if (practica) await boton(p, 'Probar').dispatchEvent('pointerdown');
    const para = boton(p, '¡Para!');
    await para.waitFor();
    await espera(1500);
    if (aMedias) {
      await aMedias();
      await para.waitFor();
      const marca = (await p.locator('.ep-marca').textContent()).trim();
      comprueba(marca === '?' || parseFloat(marca.replace(',', '.')) >= 1.5, `El reloj ha vuelto a empezar: ${marca}`);
    }
    await para.dispatchEvent('pointerdown');
    if (practica) await ve(p, 'Te faltaron');
  },

  'Mitad y mitad': async function mitad(p, { practica, aMedias }) {
    const tabla = p.locator('.mm-tabla');
    const marcas = p.locator('.mm-marcas span');
    const hecho = (i) => marcas.nth(i).filter({ hasText: ',' });
    for (let i = 0; i < (practica ? 1 : 3); i++) {
      /* Un trazo de lado a lado por el centro del dibujo; si no corta, de arriba abajo. */
      await tabla.scrollIntoViewIfNeeded();
      const { x, y, width, height } = await tabla.boundingBox();
      for (const [x1, y1, x2, y2] of [[x + 4, y + height / 2, x + width - 4, y + height / 2], [x + width / 2, y + 4, x + width / 2, y + height - 4]]) {
        await p.mouse.move(x1, y1);
        await p.mouse.down();
        await p.mouse.move(x2, y2, { steps: 8 });
        await p.mouse.up();
        await espera(200);
        if (await hecho(i).count()) break;
      }
      await hecho(i).waitFor({ timeout: 2000 });
      /* Los trozos se quedan un momento antes de la forma siguiente. */
      await espera(2000);
      if (!i && aMedias) {
        const antes = await marcas.nth(0).textContent();
        await aMedias();
        await hecho(0).waitFor();
        comprueba(await marcas.nth(0).textContent() === antes, 'Al recargar se ha perdido el primer corte');
      }
    }
  },

  'El rebaño': async function rebano(p, { practica, aMedias }) {
    if (practica) await boton(p, 'Probar').click();
    if (aMedias) {
      await espera(1500);
      await aMedias();
    }
    /* El teclado (o, con ayudas, tres números) sale cuando han pasado las ovejas. */
    const numeros = p.getByRole('button', { name: /^\d+$/ });
    await numeros.first().waitFor({ timeout: 30000 });
    /* El teclado acaba en 0; las tres opciones se contestan de un toque. */
    if (await boton(p, 'Eso es').count()) {
      await boton(p, '1').click();
      await boton(p, '0').click();
      await boton(p, 'Eso es').click();
    } else await numeros.nth(1).click();
    if (practica) await ve(p, /Has dicho|¡Las/);
  },

  'La mecha': async function mecha(p, { practica, aMedias }) {
    const planto = boton(p, '¡Me planto!');
    if (practica) {
      await boton(p, 'Encender').click();
      await espera(1200);
      await planto.dispatchEvent('pointerdown');
      await boton(p, 'Plantado').waitFor();
      return;
    }
    /* Se planta en cada mecha que llegue a tiempo, hasta que se acaban. */
    const fin = p.getByRole('button', { name: /Se acabó/ });
    const limite = Date.now() + 60000;
    while (!(await fin.isVisible()) && !(await p.locator('.puntos').isVisible())) {
      comprueba(Date.now() < limite, 'Las mechas no se acaban');
      if (await planto.isVisible()) {
        await espera(1200);
        if (await planto.isVisible()) await planto.dispatchEvent('pointerdown');
        await planto.waitFor({ state: 'hidden', timeout: 30000 });
        if (aMedias) {
          const llevo = () => p.locator('.me-total').textContent();
          const antes = await llevo();
          await aMedias();
          comprueba(await llevo() === antes, `Al recargar ha cambiado lo que llevaba: ${antes}`);
          aMedias = null;
        }
      }
      await espera(200);
    }
  },

  'Eco': async function eco(p, { practica, aMedias }) {
    if (practica) await boton(p, 'Probar').click();
    const toca = p.locator('.ec-es-toca');
    /* La serie que acaba de sonar: tantos como puntos hay bajo «Te toca». */
    const serie = async () => {
      await toca.waitFor({ timeout: 30000 });
      const n = await p.locator('.ec-puntos i').count();
      return (await p.evaluate(() => window.__tambores.splice(0))).slice(-n);
    };
    const tocar = (nombre) => p.getByRole('button', { name: nombre, exact: true }).dispatchEvent('pointerdown');
    for (const nombre of await serie()) { await tocar(nombre); await espera(250); }
    await p.locator('.ec-es-bien').waitFor();
    if (practica) return;
    if (aMedias) await aMedias();
    /* Y a fallar hasta que se acabe (con ayudas se perdona una vez). */
    const fin = p.locator('.ec-es-fin');
    while (!(await fin.count())) {
      await p.locator('.ec-es-toca, .ec-es-fin').waitFor({ timeout: 30000 });
      if (await fin.count()) break;
      const [primero] = await serie();
      await tocar(['rojo', 'amarillo', 'azul', 'verde'].map((c) => `Tambor ${c}`).find((t) => t !== primero));
      await toca.waitFor({ state: 'hidden' });
    }
  },

  'Calcado': async function calcado(p, { practica, aMedias }) {
    if (practica) await boton(p, 'Ver el dibujo').click();
    /* El papel sale cuando el modelo se esconde. */
    await p.locator('.papel canvas').waitFor();
    await trazo(p, [0.2, 0.8], [0.5, 0.2]);
    if (aMedias) {
      await aMedias();
      await p.locator('.papel canvas').waitFor();
      comprueba(await boton(p, 'Deshacer').isEnabled(), 'Al recargar se ha perdido el dibujo');
    }
    await trazo(p, [0.5, 0.2], [0.8, 0.8]);
    await boton(p, 'Ya está').click();
    if (practica) await ve(p, 'el modelo');
  },

  'Mini garabatos': async function garabatos(p, { practica, aMedias, todos }) {
    const dibuja = p.locator('.gg-dibuja');
    await p.locator('.gg-dibuja, .gg-adivina').waitFor();
    if (await dibuja.count()) {
      await trazo(p, [0.2, 0.3], [0.8, 0.3]);
      if (aMedias) {
        await aMedias();
        await p.locator('.papel canvas').waitFor();
        comprueba(await boton(p, 'Deshacer').isEnabled(), 'Al recargar se ha perdido el dibujo');
      }
      await trazo(p, [0.8, 0.3], [0.5, 0.8]);
      return;
    }
    const palabras = p.locator('.gg-palabras button');
    if (practica) {
      await palabras.first().click();
      return;
    }
    /* La palabra está en el móvil de quien dibuja: se mira. */
    let buena = '';
    for (let i = 0; i < 50 && !buena; i++) {
      for (const m of todos) {
        const toca = m.locator('.gg-toca b');
        if (await toca.count()) buena = (await toca.textContent()).trim().replace(/^(un|una|unos|unas) /i, '').toLowerCase();
      }
      if (!buena) await espera(200);
    }
    comprueba(buena, 'Nadie tiene la palabra');
    const textos = (await palabras.allTextContents()).map((t) => t.trim().toLowerCase());
    comprueba(textos.includes(buena), `«${buena}» no está entre las palabras`);
    /* Primero una mala: se apaga y hay que esperar, también tras recargar. */
    const mala = palabras.nth(textos.findIndex((t) => t !== buena));
    await mala.click();
    if (aMedias) {
      await aMedias();
      await palabras.first().waitFor();
      comprueba(/gg-mala/.test(await mala.getAttribute('class')), 'Al recargar se puede volver a tocar la fallada');
    }
    await p.locator('.gg-quieto').waitFor({ state: 'detached' });
    await palabras.nth(textos.indexOf(buena)).click();
  },
};

/* Recarga el móvil a mitad del juego: lo guardado de la partida no cambia (salvo la versión del dibujo). */
async function recargar(p) {
  const guardado = () => p.evaluate(() => Object.keys(localStorage).filter((k) => k.indexOf('party-partida-') === 0).map((k) => `${k} ${localStorage.getItem(k)}`).join().replace(/"v":\d+/g, 'v'));
  const antes = await guardado();
  comprueba(antes, 'No se ha guardado nada de la partida');
  await p.reload();
  await p.locator('.movil h1').waitFor();
  await espera(300);
  const despues = await guardado();
  comprueba(despues === antes, `Al recargar ha cambiado lo guardado: ${antes} -> ${despues}`);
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
    await contexto.addInitScript(MIRAR_TAMBORES);
    const p = await contexto.newPage();
    p.setDefaultTimeout(15000);
    p.on('pageerror', (e) => errores.push(`${nombre}: ${e.message}`));
    p.on('console', (m) => { if (m.type() === 'error') errores.push(`${nombre}: ${m.text()}`); });
    return p;
  }
  const foto = (p, nombre) => p.screenshot({ path: `${CAPTURAS}/${nombre}.png` });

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
  await ana.locator('.lista li', { hasText: 'Mar' }).getByRole('switch', { name: 'Ayudas' }).click();
  await ve(mar, 'Juegas con ayudas.');
  paso('tres dentro');

  const listos = async (quienes) => { for (const m of quienes) await boton(m, 'Listo').click(); };

  /* El juego que toca, según el título de la pantalla, ya con su prueba cargada. */
  const vistos = new Set();
  let turno = 0, titulo = '', marca = '';
  async function enPrueba() {
    await tele.locator('.prueba .frase').filter({ hasNotText: 'Cargando' }).waitFor();
    titulo = (await tele.locator('.prueba h1').textContent()).trim();
    comprueba(JUGAR[titulo], `No sé jugar a «${titulo}»`);
    vistos.add(titulo);
    marca = `j${++turno}-${titulo.toLowerCase().replace(/ /g, '-')}`;
    paso(`juego ${turno}: ${titulo}`);
    await espera(600);
    await foto(tele, `${marca}-prueba`);
  }

  /* De la cuenta al resultado. Juegan todos a la vez: el reloj de cada móvil ya corre. */
  async function jugar(quienes, recarga) {
    await tele.locator('.juego').waitFor();
    await Promise.all(quienes.map((m) => m.locator('.movil h1', { hasText: titulo }).waitFor()));
    await espera(900);
    await foto(tele, `${marca}-juego`);
    await foto(quienes[0], `${marca}-juego-movil`);
    await foto(quienes.at(-1), `${marca}-juego-movil-ayudas`);
    await Promise.all(quienes.map(async (m, i) => {
      await espera(i * 500);
      await JUGAR[titulo](m, { practica: false, aMedias: m === recarga ? () => recargar(m) : null, todos: quienes });
    }));
    await tele.locator('.resultado').waitFor({ timeout: 75000 });
    await espera(2600);
    await foto(tele, `${marca}-resultado`);
    await foto(quienes[0], `${marca}-resultado-movil`);
  }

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

  await boton(ana, '5').click();

  /* Doble toque en «Empezar»: el segundo cae en «Empezar ya» y no se salta la prueba. */
  await boton(ana, 'Empezar').click();
  await boton(ana, 'Empezar ya').click();
  await enPrueba();
  await asentar();
  comprueba(await tele.locator('.prueba').count() === 1, 'El doble toque en «Empezar» se ha saltado la prueba');
  await foto(mar, `${marca}-prueba-movil-ayudas`);
  await JUGAR[titulo](luis, { practica: true, todos: [] });
  await foto(luis, `${marca}-prueba-movil`);
  await boton(ana, 'Listo').click();
  await tele.locator('.persona.hecho').waitFor();
  await foto(tele, '07-prueba');
  await tamanos('07-prueba');
  await foto(ana, '08-movil-prueba-listo');
  await listos([luis, mar]);
  await tele.locator('.cuenta').waitFor();
  await foto(tele, '09-cuenta');
  await foto(ana, '09-movil-cuenta');
  await jugar(moviles);
  await tamanos(`${marca}-resultado`);
  await foto(luis, '13-movil-resultado-otro');

  /* La prueba de los siguientes: Luis prueba, y capturas de su móvil y del de Mar, con ayudas. */
  async function probar() {
    await enPrueba();
    await foto(mar, `${marca}-prueba-movil-ayudas`);
    await JUGAR[titulo](luis, { practica: true, todos: [] });
    await foto(luis, `${marca}-prueba-movil`);
  }

  await asentar();
  await boton(ana, 'Seguir').click();
  await probar();
  await boton(ana, 'Listo').click();
  await tele.reload();
  await tele.locator('.prueba .frase').filter({ hasNotText: 'Cargando' }).waitFor();
  await tele.waitForFunction(() => !document.querySelector('.persona.fuera') && document.querySelectorAll('.persona').length === 3, null, { timeout: 30000 });
  await foto(tele, '14-prueba-tras-recargar');
  paso('pantalla recargada');
  await listos(moviles);
  await jugar(moviles, luis);
  paso('un móvil ha recargado a mitad del juego');

  await asentar();
  await boton(ana, 'Seguir').click();
  await probar();
  await ana.close({ runBeforeUnload: true });
  await boton(luis, 'Empezar ya').waitFor({ timeout: 30000 });
  await foto(luis, '16-movil-nuevo-master');
  await tele.locator('.persona.fuera').waitFor();
  await foto(tele, '16-master-fuera');
  paso('el máster se ha ido y manda Luis');
  await listos([luis, mar]);
  await jugar([luis, mar]);

  while (turno < 5) {
    await asentar();
    await boton(luis, 'Seguir').click();
    await probar();
    await listos([luis, mar]);
    await jugar([luis, mar]);
  }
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

  /* Con alguien nuevo, otra partida solo con los juegos que no han salido: se apagan los demás. */
  const menu = async (p, opcion, si) => {
    await boton(p, 'Menú').click();
    await boton(p, opcion).click();
    await boton(p, si).click();
  };
  const noa = await abrir('Noa', { width: 320, height: 568 }, true);
  await noa.goto(`${WEB}?sala=${codigo}`);
  await noa.getByPlaceholder('Tu nombre').fill('Noa');
  await boton(noa, 'Elegir personaje').click();
  await noa.getByRole('button', { name: 'Elegir uno hecho' }).click();
  await noa.getByRole('button', { name: 'Mago' }).click();
  await boton(noa, 'Entrar').click();
  await tele.locator('.persona b', { hasText: 'Noa' }).waitFor();
  const primeros = [...vistos];
  for (const nombre of primeros) await boton(luis, nombre).click();
  await boton(luis, '3').click();
  await asentar();
  await boton(luis, 'Empezar').click();
  const segundos = [luis, mar, noa];
  for (let i = 0; i < 3; i++) {
    if (i) {
      await asentar();
      await boton(luis, 'Seguir').click();
    }
    await probar();
    await listos(segundos);
    await jugar(segundos);
  }
  comprueba(vistos.size === Object.keys(JUGAR).length, `Solo han salido: ${[...vistos].join(', ')}`);
  await asentar();
  await boton(luis, 'Seguir').click();
  await tele.locator('.final').waitFor();
  await asentar();
  await boton(luis, 'Otra partida').click();
  await tele.locator('.sala').waitFor();
  paso('han salido todos los juegos');

  /* Y en otra, uno sale a mitad del juego y el máster la termina desde el menú. */
  await asentar();
  await boton(luis, 'Empezar').click();
  await enPrueba();
  await asentar();
  await listos([luis, mar, noa]);
  await tele.locator('.juego').waitFor();

  await boton(mar, 'Menú').click();
  await foto(mar, '19-menu');
  await boton(mar, 'Salir de la sala').click();
  await foto(mar, '19-menu-confirma');
  await boton(mar, 'Sí, salir').click();
  await mar.getByRole('button', { name: 'Esta es la pantalla' }).waitFor();
  comprueba(!new URL(mar.url()).search, `Al salir se queda en ${mar.url()}`);
  await tele.waitForFunction(() => [...document.querySelectorAll('.juego .persona b')].map((b) => b.textContent).join() === 'Ana Mari,Luis,Noa');
  paso('uno ha salido a mitad del juego y la partida sigue');

  await boton(luis, 'Menú').click();
  await foto(luis, '20-menu-master');
  await boton(luis, 'Seguir jugando').click();
  await menu(luis, 'Terminar la partida', 'Sí, terminar');
  await tele.locator('.sala').waitFor();
  await boton(luis, 'Empezar').waitFor();
  comprueba(await tele.locator('.persona:not(.fuera)').count() === 2, 'Al terminar no está la misma gente');
  paso('partida terminada desde el móvil');

  /* Con el mando de la tele se abre la confirmación y se dice que no. */
  await tele.keyboard.press('ArrowRight');
  await tele.keyboard.press('Enter');
  await tele.locator('.confirma').waitFor();
  await foto(tele, '21-cerrar');
  await tele.keyboard.press('Enter');
  await tele.locator('.confirma').waitFor({ state: 'detached' });

  await menu(luis, 'Cerrar la sala', 'Sí, cerrar');
  await ve(noa, 'Se ha cerrado la sala');
  await foto(noa, '22-movil-cerrada');
  await tele.getByRole('button', { name: 'Esta es la pantalla' }).waitFor();
  paso('sala cerrada desde el móvil');

  await navegador.close();
  if (errores.length) console.log(`Errores de página:\n${errores.join('\n')}`);
}

main().then(() => { parar(); console.log('Bien'); }, (e) => {
  parar();
  console.error(errores.join('\n'));
  console.error(e);
  process.exit(1);
});
