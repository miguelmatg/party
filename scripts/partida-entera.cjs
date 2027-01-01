/*
 * Partidas enteras con una pantalla y tres móviles por sala, en tres partes con cuatro juegos cada una.
 *
 * La 1 lleva lo que suele pasar, en una sala: un máster que cambia de nombre, dobles toques, un móvil
 * que recarga a mitad del juego, la pantalla que se recarga y un máster que se va; una partida de tres
 * juegos y otra con el cuarto. La 2 y la 3 abren dos salas a la vez, con dos juegos cada una (si no,
 * no caben en el tiempo) y un móvil de 320×568; el máster termina la partida desde el menú. En la 3,
 * además, uno sale a mitad de un juego y se cierra la sala desde el móvil. Los juegos salen
 * barajados: se juega al que diga el título.
 *
 *   node scripts/partida-entera.cjs [--parte 1|2|3] [--sin-compilar]
 *
 * Sin `--parte` hace las tres seguidas. Las tres pueden ir a la vez.
 *
 * Necesita Playwright instalado aparte, como `npm run arte`. Compila él solo (salvo con
 * `--sin-compilar`) y deja las capturas de cada fase en /tmp/party-capturas/ (o …-parte1, 2 y 3).
 */
const { JUGAR, asentar, boton, comprueba, correr, espera, montar, recargar, ve } = require('./comun-partida.cjs');

const i = process.argv.indexOf('--parte');
const PARTE = i < 0 ? 0 : Number(process.argv[i + 1]);
const CAPTURAS = `/tmp/party-capturas${PARTE ? `-parte${PARTE}` : ''}`;
/* Los de cada parte y sala, repartidos por lo que tardan. Los que piden tres jugadores, en la 2 o la 3. */
const PRIMERA = ['En punto', 'Mitad y mitad', 'Frena', 'Calcado'];
const SALAS = {
  2: [['La mecha', 'Laberinto'], ['El intruso', 'Mini garabatos']],
  3: [['Moscas', 'Eco'], ['El rebaño', 'La menos pensada']],
};
const TODOS = PRIMERA.concat(...SALAS[2], ...SALAS[3]);

async function main() {
  comprueba([0, 1, 2, 3].indexOf(PARTE) >= 0, 'No hay esa parte');
  const web = await montar(CAPTURAS);
  if (PARTE <= 1) await sala(web, { nombre: 'p1' });
  for (const parte of [2, 3]) {
    if (PARTE && PARTE !== parte) continue;
    /* El cierre de la sala, en la última de la 3. */
    await Promise.all(SALAS[parte].map((juegos, i) => sala(web, { nombre: `p${parte}${'ab'[i]}`, juegos, cierra: parte === 3 && i === 1 })));
  }
  return web.cerrar();
}

/* Una sala entera. Sin `juegos`, la de la parte 1. */
async function sala(web, { nombre: cual, juegos, cierra }) {
  const { WEB, abrir } = web;
  const paso = (t) => web.paso(`${cual}: ${t}`);
  const foto = (p, n) => web.foto(p, `${cual}-${n}`);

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
    const m = await abrir(nombre, juegos && nombre === 'Mar' ? { width: 320, height: 568 } : { width: 375, height: 720 }, true);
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

  /* Deja encendidos solo esos juegos: primero enciende, que uno tiene que quedar siempre. */
  async function elegir(master, nombres) {
    for (const si of [true, false]) {
      for (const nombre of TODOS) {
        const b = boton(master, nombre);
        if ((nombres.indexOf(nombre) >= 0) === si && (await b.getAttribute('aria-pressed') === 'true') !== si) await b.click();
      }
    }
  }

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
    /* Los botones de abajo no hacen caso recién cambiada la pantalla, y alguna práctica es un toque. */
    await asentar();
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

  /* La prueba de los siguientes: Luis prueba, y capturas de su móvil y del de Mar, con ayudas. */
  async function probar() {
    await enPrueba();
    await foto(mar, `${marca}-prueba-movil-ayudas`);
    await JUGAR[titulo](luis, { practica: true, todos: [] });
    await foto(luis, `${marca}-prueba-movil`);
  }

  const menu = async (p, opcion, si) => {
    await boton(p, 'Menú').click();
    await boton(p, opcion).click();
    await boton(p, si).click();
  };
  await boton(ana, '3').click();
  if (!juegos) return primera();
  await grupo();
  if (cierra) await final();
  return;

  async function terminar(master) {
    await asentar();
    await menu(master, 'Terminar la partida', 'Sí, terminar');
    await tele.locator('.sala').waitFor();
    await boton(master, 'Empezar').waitFor();
    paso(`han salido: ${[...vistos].join(', ')}`);
  }

  /* Los dos de esta sala, de una partida de tres que se termina desde el menú. */
  async function grupo() {
    await elegir(ana, juegos);
    await asentar();
    await boton(ana, 'Empezar').click();
    for (let i = 0; i < juegos.length; i++) {
      if (i) {
        await asentar();
        await boton(ana, 'Seguir').click();
      }
      await probar();
      await listos(moviles);
      await jugar(moviles);
    }
    await terminar(ana);
    comprueba(juegos.every((j) => vistos.has(j)), `Han salido: ${[...vistos].join(', ')}`);
  }

  async function primera() {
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

    await elegir(ana, PRIMERA);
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

    while (turno < 3) {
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

    /* Y otra solo con el que no ha salido, que el máster termina desde el menú. */
    const falta = PRIMERA.filter((n) => !vistos.has(n));
    comprueba(falta.length === 1, `Tenía que quedar uno: ${falta.join(', ')}`);
    await elegir(luis, falta);
    await asentar();
    await boton(luis, 'Empezar').click();
    await probar();
    await listos([luis, mar]);
    await jugar([luis, mar]);
    await terminar(luis);
  }

  async function final() {
    await elegir(ana, TODOS);
    /* Y en otra, uno sale a mitad del juego y el máster la termina desde el menú. */
    await asentar();
    await boton(ana, 'Empezar').click();
    await enPrueba();
    await asentar();
    await listos(moviles);
    await tele.locator('.juego').waitFor();

    await boton(mar, 'Menú').click();
    await foto(mar, '19-menu');
    await boton(mar, 'Salir de la sala').click();
    await foto(mar, '19-menu-confirma');
    await boton(mar, 'Sí, salir').click();
    await mar.getByRole('button', { name: 'Esta es la pantalla' }).waitFor();
    comprueba(!new URL(mar.url()).search, `Al salir se queda en ${mar.url()}`);
    await tele.waitForFunction(() => [...document.querySelectorAll('.juego .persona b')].map((b) => b.textContent).join() === 'Ana,Luis');
    paso('uno ha salido a mitad del juego y la partida sigue');

    await boton(ana, 'Menú').click();
    await foto(ana, '20-menu-master');
    await boton(ana, 'Seguir jugando').click();
    await menu(ana, 'Terminar la partida', 'Sí, terminar');
    await tele.locator('.sala').waitFor();
    await boton(ana, 'Empezar').waitFor();
    comprueba(await tele.locator('.persona:not(.fuera)').count() === 2, 'Al terminar no está la misma gente');
    paso('partida terminada desde el móvil');

    /* Con el mando de la tele se abre la confirmación y se dice que no. */
    await tele.keyboard.press('ArrowRight');
    await tele.keyboard.press('Enter');
    await tele.locator('.confirma').waitFor();
    await foto(tele, '21-cerrar');
    await tele.keyboard.press('Enter');
    await tele.locator('.confirma').waitFor({ state: 'detached' });

    await menu(ana, 'Cerrar la sala', 'Sí, cerrar');
    await ve(luis, 'Se ha cerrado la sala');
    await foto(luis, '22-movil-cerrada');
    await tele.getByRole('button', { name: 'Esta es la pantalla' }).waitFor();
    paso('sala cerrada desde el móvil');
  }
}

correr(main);
