/*
 * Una partida entera de Tablero a una copa con una pantalla y cuatro móviles (Mar, con ayudas),
 * tocando solo lo que se ve. Por el camino: la pantalla se recarga mientras alguien mueve, se
 * recarga el móvil de quien tiene el turno, Eva se va y Noa entra a mitad.
 *
 *   node scripts/partida-tablero.cjs [--sin-compilar] [--duelo penaltis|escondite|soga|vaqueros] [--bingo]
 *
 * Con `--duelo`, las batallas son de ese y la partida acaba en cuanto se ha jugado una (un minuto).
 * Con `--bingo`, se deja un cartón a punto en la partida guardada y se comprueba el bingo (menos de un minuto).
 * Para probar los tres a la vez: compilar antes (`npx vite build`) y lanzarlos con `--sin-compilar`.
 *
 * Como partida-entera.cjs. El tablero va con una semilla y deprisa (src/tablero/ensayo.ts).
 * Las capturas quedan en /tmp/party-capturas-tablero/.
 */
const { JUGAR, asentar, boton, comprueba, correr, espera, montar, ve } = require('./comun-partida.cjs');

const DUELOS = { penaltis: 'Penaltis', escondite: 'Escondite', soga: 'La soga', vaqueros: 'Vaqueros' };
const DUELO = process.argv.includes('--duelo') ? process.argv[process.argv.indexOf('--duelo') + 1] : undefined;
const BINGO = process.argv.includes('--bingo');
const CAPTURAS = `/tmp/party-capturas-tablero${DUELO ? `-${DUELO}` : BINGO ? '-bingo' : ''}`;
/* Con la 15 y un duelo, la primera tirada es batalla y alguien mira. */
const ENSAYO = { semilla: Number(process.env.SEMILLA) || (DUELO ? 15 : 81), ritmo: DUELO ? 3 : 2, duelo: DUELO };
const TOPE = 7 * 60 * 1000;

const hay = (p, selector) => p.locator(selector).first().isVisible();

async function main() {
  comprueba(!DUELO || DUELOS[DUELO], `No hay ningún duelo «${DUELO}»`);
  const { WEB, paso, abrir, foto, entrar, cerrar } = await montar(CAPTURAS);
  const limite = Date.now() + TOPE;

  const tele = await abrir('pantalla', { width: 1280, height: 720 }, false);
  await tele.context().addInitScript((e) => localStorage.setItem('party-ensayo', JSON.stringify(e)), ENSAYO);
  async function tamanos(nombre) {
    await foto(tele, `${nombre}-1280x720`);
    for (const [ancho, alto] of [[960, 540], [800, 1280]]) {
      await tele.setViewportSize({ width: ancho, height: alto });
      await espera(250);
      await foto(tele, `${nombre}-${ancho}x${alto}`);
    }
    await tele.setViewportSize({ width: 1280, height: 720 });
    await espera(150);
  }

  await tele.goto(WEB);
  await boton(tele, 'Esta es la pantalla').click();
  await tele.locator('.codigo').waitFor();
  const codigo = (await tele.locator('.codigo').textContent()).trim();
  await tele.locator('.aviso').waitFor({ state: 'detached' });

  let moviles = [];
  async function nuevo(nombre, personaje) {
    const p = await entrar(codigo, nombre, personaje);
    await tele.getByText(nombre, { exact: true }).first().waitFor({ state: 'attached' });
    moviles.push({ nombre, p });
    return p;
  }
  const ana = await nuevo('Ana', 'Pirata');
  await nuevo('Luis', 'Mago');
  if (BINGO) return bingo();
  const mar = await nuevo('Mar', 'Reina');
  await nuevo('Eva', 'Al azar');
  await boton(ana, 'Tablero').click();
  await boton(ana, '1').click();
  /* Los más largos, fuera, que ya los juega partida-entera. */
  for (const largo of ['La mecha', 'Moscas', 'El intruso', 'La menos pensada']) await boton(ana, largo).click();
  await ana.locator('.lista li', { hasText: 'Mar' }).getByRole('switch', { name: 'Ayudas' }).click();
  await ve(mar, 'Juegas con ayudas.');
  await foto(ana, 'movil-sala-master');
  await foto(tele, 'sala');
  await asentar();
  await boton(ana, 'Empezar').click();
  await tele.locator('.tira-t').waitFor();
  paso('cuatro dentro, empieza el tablero');

  /* Quien tiene el turno, a falta de un número que sale caiga donde caiga. */
  async function bingo() {
    await boton(ana, 'Tablero').click();
    await boton(ana, '1').click();
    await asentar();
    await boton(ana, 'Empezar').click();
    await tele.locator('.tira-t').waitFor();
    const guardada = () => tele.evaluate(() => JSON.parse(localStorage.getItem('party-pantalla')).partida);
    /* Los dados que sacará la semilla recién recargada: así cae en la 10, que está vacía. */
    let s = ENSAYO.semilla;
    const dado = () => 1 + Math.floor(((s = (s * 48271) % 2147483647) / 2147483647) * 6);
    const salida = (40 - dado() - dado()) % 30;
    const quien = await tele.evaluate((casilla) => {
      const g = JSON.parse(localStorage.getItem('party-pantalla'));
      const t = g.partida.tab;
      const id = t.orden[t.turnoDe];
      t.numeros = t.numeros.map((_, c) => (c ? 7 : 0));
      for (const k of Object.keys(t.fichas)) t.fichas[k].carton = { numeros: k === id ? [7] : [8, 9], marcados: [] };
      t.fichas[id].casilla = casilla;
      localStorage.setItem('party-pantalla', JSON.stringify(g));
      location.reload();
      return id;
    }, salida);
    await espera(500);
    await tele.locator('.tira-t').waitFor();
    await tele.waitForFunction(() => document.querySelector('.tanteo') && !document.querySelector('.tanteo li.fuera'), null, { timeout: 30000 });
    const nombre = (await guardada()).jugadores.find((j) => j.id === quien).nombre;
    const turno = moviles.find((m) => m.nombre === nombre);
    await turno.p.locator('button.tirar').waitFor();
    await asentar();
    await turno.p.locator('button.tirar').click();
    await tele.locator('.tira-t').waitFor({ state: 'detached' });
    const monedas = async () => (await guardada()).jugadores.map((j) => j.puntos);
    const antes = await guardada();
    const esperadas = antes.jugadores.map((j) => j.puntos + (j.id === quien ? 10 : 0));
    comprueba(antes.fase === 'mueve' && !antes.tab.bingo, 'El bingo se ha cobrado antes de acabar de mover');

    await tele.locator('.anuncio').waitFor({ timeout: 30000 });
    await espera(700);
    await foto(tele, 'bingo');
    await turno.p.locator('.carton .canto strong').waitFor();
    comprueba(!(await turno.p.locator('.dados').isVisible()), 'El móvil enseña dados durante el anuncio');
    await foto(turno.p, 'movil-bingo');
    comprueba(String(await monedas()) === String(esperadas), 'No se han cobrado 10');
    await tele.reload();
    await tele.locator('.anuncio').waitFor();
    paso(`bingo de ${nombre}, y la pantalla recargada en pleno anuncio`);

    await tele.locator('.anuncio').waitFor({ state: 'detached', timeout: 15000 });
    await tele.locator('.tira-t').waitFor();
    const luego = await guardada();
    comprueba(String(await monedas()) === String(esperadas), 'Los 10 no se han cobrado una sola vez');
    comprueba(luego.fase === 'tirada' && luego.tab.orden[luego.tab.turnoDe] !== quien, 'No sigue el turno siguiente');
    await foto(tele, 'despues');
    paso(`cobrado una vez (${esperadas.join(' y ')} monedas) y tira el siguiente`);
    await cerrar();
  }

  const vistas = new Set();
  const cuenta = { tiradas: 0, juegos: 0, batallas: 0, duelos: 0, bingos: 0, votos: 0 };
  /* Una captura de cada cosa, la primera vez. */
  const una = async (clave, hacer) => { if (!vistas.has(clave)) { vistas.add(clave); await hacer(); } };

  async function tirada() {
    let turno;
    for (const m of moviles) if (await hay(m.p, 'button.tirar')) turno = m;
    if (!turno) return;
    const n = cuenta.tiradas + 1;
    /* Con un duelo pedido se va a lo corto: ni recargas ni idas y venidas. */
    if (DUELO) {
      await asentar();
      await turno.p.locator('button.tirar').click();
      await tele.locator('.tira-t').waitFor({ state: 'detached' });
      cuenta.tiradas = n;
      return;
    }
    if (n === 2) {
      await turno.p.reload();
      await turno.p.locator('button.tirar').waitFor();
      paso(`recarga el móvil de ${turno.nombre}, que tiene el turno`);
    }
    if (n === 3 && moviles.some((m) => m.nombre === 'Eva')) {
      const eva = moviles.find((m) => m.nombre === 'Eva');
      await boton(eva.p, 'Menú').click();
      await boton(eva.p, 'Salir de la sala').click();
      await boton(eva.p, 'Sí, salir').click();
      await boton(eva.p, 'Esta es la pantalla').waitFor();
      moviles = moviles.filter((m) => m !== eva);
      paso('Eva se va');
      if (turno === eva) return;
    }
    if (n === 4) {
      await nuevo('Noa', 'Al azar');
      paso('Noa entra a mitad');
    }
    /* El mapa ya cerca de quien tira. */
    await una('tirada', async () => { await espera(2000); await tamanos('tirada'); await foto(turno.p, 'movil-tirada'); });
    await asentar();
    await turno.p.locator('button.tirar').click();
    await tele.locator('.tira-t').waitFor({ state: 'detached' });
    cuenta.tiradas = n;
    if (n === 1) {
      await espera(600);
      await foto(tele, 'mueve-dados');
      await tele.reload();
      await tele.locator('.escena-tablero, .prueba').waitFor();
      await tele.waitForFunction(() => !document.querySelector('.tanteo li.fuera'), null, { timeout: 30000 });
      paso('pantalla recargada mientras mueve');
    } else if (n === 2) {
      await espera(1500);
      await foto(tele, 'mueve-anda');
      await foto(turno.p, 'movil-mueve');
    }
  }

  async function juego() {
    await tele.locator('.prueba .frase').filter({ hasNotText: 'Cargando' }).waitFor();
    const titulo = (await tele.locator('.prueba h1').textContent()).trim();
    const batalla = (await tele.locator('.prueba .ronda').textContent()).includes('Batalla');
    const clase = batalla ? 'batalla' : 'juego';
    const n = ++cuenta[`${clase}s`];
    paso(`${clase} ${n}: ${titulo}`);
    await espera(900);
    const pelean = [], miran = [];
    for (const m of moviles) {
      await m.p.locator('.movil button:has-text("Listo"), .movil button.equipo').first().waitFor();
      (await m.p.locator('button.equipo').count() ? miran : pelean).push(m);
    }
    comprueba(pelean.length, 'Nadie juega');
    for (const m of miran) {
      await m.p.locator('button.equipo').nth(0).click();
      await m.p.locator('button.equipo.e0.si').waitFor();
      /* Y cambia de idea. */
      await m.p.locator('button.equipo').nth(1).click();
      await m.p.locator('button.equipo.e1.si').waitFor();
      cuenta.votos++;
    }
    await una(`${clase}-prueba`, async () => {
      await espera(400);
      await tamanos(`${clase}-prueba`);
      await foto(pelean[0].p, `movil-${clase}-prueba`);
      if (miran.length) await foto(miran[0].p, 'movil-voto');
    });
    await asentar();
    for (const m of pelean) await boton(m.p, 'Listo').click();
    await tele.locator('.juego').waitFor();
    await Promise.all(pelean.map((m) => m.p.locator('.movil h1', { hasText: titulo }).waitFor()));
    await espera(600);
    await una(`${clase}-juego`, async () => {
      await foto(tele, `${clase}-juego`);
      if (miran.length) await foto(miran[0].p, 'movil-votado');
    });
    const todos = pelean.map((m) => m.p);
    await Promise.all(todos.map(async (p, i) => {
      await espera(i * 400);
      await JUGAR[titulo](p, { practica: false, aMedias: null, todos });
    }));
    const duelo = Object.values(DUELOS).includes(titulo);
    if (duelo) {
      comprueba(batalla, `${titulo} fuera de una batalla`);
      cuenta.duelos++;
      /* Mientras se revela, los móviles no dicen nada y no se puede seguir. */
      await tele.locator('.revelado').waitFor({ timeout: 75000 });
      await espera(600);
      for (const m of moviles) {
        await m.p.getByRole('heading', { name: 'Mira la pantalla' }).waitFor();
        comprueba(!(await boton(m.p, 'Seguir').count()), 'Se puede seguir durante el revelado');
      }
      await foto(tele, `revelado-${titulo}`);
      await foto(pelean[0].p, `movil-revelado-${titulo}`);
    }
    await tele.locator('.resultado').waitFor({ timeout: 75000 });
    await espera(2600);
    await una(`${clase}-resultado`, async () => {
      await tamanos(`${clase}-resultado`);
      await foto(pelean[0].p, `movil-${clase}-resultado`);
      if (miran.length) await foto(miran[0].p, 'movil-voto-resultado');
    });
    await asentar();
    await boton(ana, 'Seguir').click();
    await tele.locator('.resultado').waitFor({ state: 'detached' });
  }

  while (!(await hay(tele, '.final')) && !(DUELO && cuenta.duelos)) {
    comprueba(Date.now() < limite, 'La partida no se acaba en 7 minutos');
    if (await hay(tele, '.tira-t')) await tirada();
    else if (await hay(tele, '.prueba')) await juego();
    else {
      /* Moviendo: el cartel de batalla se ve un momento. */
      if (await hay(tele, '.cartelon.batalla')) await una('cartel', () => tamanos('batalla-cartel'));
      /* El bingo va solo: se cuenta cada anuncio y cada móvil lo dice, con el cartón sin botones. */
      if (await hay(tele, '.anuncio')) {
        cuenta.bingos++;
        await foto(tele, 'bingo');
        await moviles[0].p.locator('.carton .canto strong').waitFor();
        comprueba(await moviles[0].p.locator('.carton .numeros li').count() && !(await moviles[0].p.locator('.carton button').count()), 'El cartón lleva botones');
        await tele.locator('.anuncio').waitFor({ state: 'detached' });
        paso('bingo');
      }
      if (await hay(tele, '.gran-copa')) await una('copa', () => foto(tele, 'copa'));
      if (await hay(tele, '.ruleta')) await una('ruleta', () => foto(tele, 'sorpresa'));
      await espera(150);
    }
  }
  if (DUELO) {
    paso(`duelo jugado: ${DUELOS[DUELO]}, ${cuenta.tiradas} tiradas, ${cuenta.votos} votos`);
    return cerrar();
  }
  await espera(3000);
  await tamanos('final');
  for (const m of moviles) await m.p.getByRole('heading', { name: /¡Has ganado!|Quedas \d/ }).waitFor();
  await foto(ana, 'movil-final');
  paso(`final: ${cuenta.tiradas} tiradas, ${cuenta.juegos} juegos, ${cuenta.batallas} batallas (${cuenta.duelos} con juego propio), ${cuenta.votos} votos, ${cuenta.bingos} bingos`);
  comprueba(cuenta.tiradas >= 5 && cuenta.batallas && cuenta.duelos && cuenta.votos && cuenta.juegos, 'Con esta semilla no se ha pasado por todo');
  await cerrar();
}

correr(main, true);
