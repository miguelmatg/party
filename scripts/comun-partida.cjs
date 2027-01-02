/* Lo común de los guiones de navegador: servidores, móviles, capturas y cómo se juega a cada juego. */
const { spawn, execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const net = require('node:net');
const { chromium } = require('playwright');

const RAIZ = path.join(__dirname, '..');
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
    const juego = p.locator('.gg-dibuja, .gg-adivina');
    await juego.waitFor();
    const dibuja = await p.locator('.gg-dibuja').count();
    const campo = p.locator('.gg-campo');
    const palabras = p.locator('.gg-palabras button');
    const abiertas = p.locator('.gg-palabras:not(.gg-quieto) button:enabled');
    if (practica && !dibuja) {
      if (await campo.count()) await campo.fill('p');
      await abiertas.first().click();
      return;
    }
    const jugar = async () => {
      if (dibuja) {
        await trazo(p, [0.2, 0.3], [0.8, 0.3]);
        if (aMedias) {
          await aMedias();
          await p.locator('.papel canvas').waitFor();
          comprueba(await boton(p, 'Deshacer').isEnabled(), 'Al recargar se ha perdido el dibujo');
        }
        await trazo(p, [0.8, 0.3], [0.5, 0.8]);
        return;
      }
      /* La palabra está en el móvil de quien dibuja: se mira. */
      let buena = '';
      for (let i = 0; i < 50 && !buena; i++) {
        for (const m of todos) {
          const toca = m.locator('.gg-toca b');
          if (await toca.count()) buena = (await toca.textContent()).trim().replace(/^(un|una|unos|unas|el|la) /i, '').toLowerCase();
        }
        if (!buena) await espera(200);
      }
      comprueba(buena, 'Nadie tiene la palabra');
      /* Con ayuda no se escribe: seis botones que se abren al rato. */
      const escribe = await campo.count();
      if (escribe) await campo.fill('a');
      await abiertas.first().waitFor();
      const textos = async () => (await palabras.allTextContents()).map((t) => t.trim().toLowerCase());
      /* Primero una mala: se quita y hay que esperar, también tras recargar. */
      const antes = await textos();
      const mala = antes.find((t) => t !== buena);
      await palabras.nth(antes.indexOf(mala)).click();
      if (aMedias) {
        await aMedias();
        await juego.waitFor();
        if (escribe) {
          await campo.fill(mala);
          comprueba(!(await textos()).includes(mala), 'Al recargar se puede volver a elegir la fallada');
        } else comprueba(await p.locator('.gg-palabras button.gg-mala').count() === 1, 'Al recargar se puede volver a tocar la fallada');
      } else {
        /* Solo puntúa el primero: se deja tiempo a quien está recargando. */
        await espera(5000);
      }
      /* Parte de la palabra; si no basta para que salga, una letra más. */
      if (escribe) {
        for (let n = 3; ; n++) {
          await campo.fill(buena.slice(0, n));
          if ((await textos()).includes(buena) || n >= buena.length) break;
        }
      }
      await p.locator('.gg-quieto').waitFor({ state: 'detached' });
      const ahora = await textos();
      comprueba(ahora.includes(buena), `«${buena}» no está entre las palabras`);
      await palabras.nth(ahora.indexOf(buena)).click();
    };
    try {
      await jugar();
    } catch (e) {
      /* En cuanto alguien acierta se acaba para todos. */
      if (await juego.count()) throw e;
    }
  },

  /* Los tres de las batallas (docs/batallas.md). */
  'Penaltis': async function penaltis(p) {
    const listo = boton(p, '¡Listo!');
    const huecos = p.locator('.pe-huecos button');
    await listo.waitFor();
    for (let i = 0; i < 5 && !(await listo.isEnabled()); i++) await huecos.nth(i % 3).click();
    await listo.click();
  },

  'Escondite': async function escondite(p) {
    const aqui = p.locator('.es-boton');
    const sitios = p.locator('.es-tocable button');
    await sitios.first().waitFor();
    for (let i = 0; i < 4 && !(await aqui.isEnabled()); i++) await sitios.nth(i * 2).click();
    await aqui.click();
  },

  'La soga': async function soga(p, { practica }) {
    const tira = p.locator('.so-boton');
    await tira.waitFor();
    /* Solo se toca encendido: apagado se resbala. */
    for (let i = 0; i < (practica ? 2 : 6); i++) {
      await p.locator('.so-boton[data-e="ya"]').waitFor();
      await tira.dispatchEvent('pointerdown', { isPrimary: true });
      await p.locator('.so-boton:not([data-e="ya"])').waitFor();
    }
  },
};

/* Los demás traen la suya en scripts/juegos/<id>.cjs, por el nombre que se ve. */
const APARTE = { Frena: 'frena', Moscas: 'moscas', Laberinto: 'laberinto', 'El intruso': 'intruso', 'La menos pensada': 'menos', Vaqueros: 'vaqueros' };
for (const nombre of Object.keys(APARTE)) JUGAR[nombre] = (p, como) => require(`./juegos/${APARTE[nombre]}.cjs`)(p, como);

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

/* Uno libre que elige el sistema: dos guiones a la vez no se pisan. */
const libre = () => new Promise((r) => {
  const s = net.createServer().listen(0, () => { const { port } = s.address(); s.close(() => r(port)); });
});

/*
 * Compila (salvo con `--sin-compilar`), arranca la web y las salas y abre el navegador.
 * `capturas`: carpeta propia, que se vacía.
 */
async function montar(capturas) {
  const inicio = Date.now();
  const paso = (t) => console.log(`${((Date.now() - inicio) / 1000).toFixed(1).padStart(5)} s  ${t}`);
  fs.rmSync(capturas, { recursive: true, force: true });
  fs.mkdirSync(capturas, { recursive: true });
  if (!process.argv.includes('--sin-compilar')) execFileSync('npx', ['vite', 'build'], { cwd: RAIZ, stdio: 'ignore' });
  const puerto = await libre(), puertoSala = await libre();
  const WEB = `http://localhost:${puerto}/`;
  arrancar('npx', ['vite', 'preview', '--port', String(puerto), '--strictPort', '--bypass-lock']);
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
  const foto = (p, nombre) => p.screenshot({ path: `${capturas}/${nombre}.png` });

  /* Entra un móvil con un personaje hecho. */
  async function entrar(codigo, nombre, personaje, viewport = { width: 375, height: 720 }) {
    const m = await abrir(nombre, viewport, true);
    await m.goto(`${WEB}?sala=${codigo}`);
    await m.getByPlaceholder('Tu nombre').fill(nombre);
    await boton(m, 'Elegir personaje').click();
    await m.getByRole('button', { name: 'Elegir uno hecho' }).click();
    await m.getByRole('button', { name: personaje }).click();
    await boton(m, 'Entrar').click();
    return m;
  }

  return { WEB, paso, abrir, foto, entrar, cerrar: () => navegador.close() };
}

/* Ejecuta el guion y apaga lo arrancado, vaya como vaya. `estricto`: un error de página es un fallo. */
function correr(main, estricto) {
  main().then(() => {
    parar();
    if (errores.length) console.log(`Errores de página:\n${errores.join('\n')}`);
    if (errores.length && estricto) process.exit(1);
    console.log('Bien');
    process.exit(0);
  }, (e) => {
    parar();
    console.error(errores.join('\n'));
    console.error(e);
    process.exit(1);
  });
}

module.exports = { JUGAR, asentar, boton, comprueba, correr, errores, espera, montar, recargar, ve };
