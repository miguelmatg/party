# Modo Party: cómo está pensado

## Quién es quién

- **Pantalla** (tele, tablet o portátil): crea la sala, guarda la partida y decide. Es la única que cambia el estado.
- **Móviles**: mandan acciones y pintan lo que les llega. Cada prueba se mide dentro del móvil, así que la conexión no da ventaja.
- **Máster**: el primer móvil que entra. Elige cuántos juegos y cuáles salen, empieza y pasa de pantalla. Si se desconecta y no vuelve en 6 segundos, pasa al siguiente conectado.

## Entradas

- `/` pregunta qué es este aparato: «Esta es la pantalla» o «Entrar con el móvil» (código). Abajo, «Prueba de fluidez».
- `/?sala=CODIGO` entra directo como móvil (es lo que lleva el QR).
- `/?prueba` abre la prueba de fluidez.

Cada entrada es un trozo aparte que se descarga solo cuando hace falta. También el creador de personajes y cada minijuego.

## Fases

`sala` → `prueba` → `cuenta` → `juego` → `resultado` → (siguiente juego: `prueba`) → … → `final` → `sala`

- **sala**: QR y código en la pantalla, y los personajes que van entrando. El máster elige 3, 5 o 10 juegos, puede apagar los que no quiera (al menos uno queda) y empieza.
- **prueba**: la pantalla explica el juego con una frase y una demostración animada. Cada móvil practica sin puntos las veces que quiera y toca «Listo», que se puede deshacer. Empieza cuando están listos todos los conectados, o cuando el máster toca «Empezar ya».
- **cuenta**: 3, 2, 1, ¡Ya!
- **juego**: acaba cuando han terminado todos los conectados, o al pasar el tiempo límite del juego.
- **resultado**: clasificación de este juego y puntos. El máster toca «Seguir».
- **final**: podio y clasificación. El máster toca «Otra partida», que vuelve a la sala con la misma gente y los puntos a cero.

## Menú del móvil

Arriba a la derecha, en cualquier fase. Abrirlo no para el juego.

- **Salir de la sala** (todos): se quita de la partida y vuelve al inicio; si vuelve a entrar, es alguien nuevo. Si mandaba, el mando pasa enseguida. No bloquea a los demás y, si no queda nadie, se vuelve a la sala. Sin conexión, sale igual, pero la pantalla lo sigue teniendo como desconectado.
- **Terminar la partida** (máster, fuera de la sala): todos a la sala, con la misma gente y los puntos a cero.
- **Cerrar la sala** (máster): para todos, como el botón de la pantalla.

## Reglas

- Solo salen los juegos encendidos; sin repetir ninguno hasta que han salido todos (con uno solo, se repite con retos distintos). La elección se conserva al jugar otra partida.
- Puntos por puesto: 10, 7, 5, 3, 2 y 1 de ahí en adelante. Con empate, los mismos puntos para todos y se salta el puesto siguiente. Quien no termina se lleva 0.
- Quien juega con ayudas suma 2 puntos más si termina. El máster las activa a cada jugador en la sala y quedan puestas siempre. En la pantalla de prueba, esa persona las puede quitar solo para ese juego.
- Quien entra a mitad de partida juega desde la siguiente pantalla de prueba, con 0 puntos.
- Quien se desconecta no bloquea. Al volver conserva su sitio, su personaje y sus puntos.
- «Cambiar» (en la sala) abre nombre y personaje sin salir: no se pierde el sitio ni el mando.
- «Empezar» y «Seguir» dicen qué pantalla se estaba viendo, y los botones de abajo del móvil no hacen nada los primeros 800 ms tras un cambio de fase: un doble toque no se salta nada.
- Recargar el móvil a mitad de «En punto» no reinicia el reloj.
- La pantalla guarda la partida: si se recarga, sigue donde estaba con el mismo código. Si estaba en `cuenta` o `juego`, vuelve a la `prueba` de ese juego; desde `juego`, con otro reto, porque el anterior ya se ha visto. Durante 5 segundos (o hasta que vuelvan todos los que estaban) no arranca sola por «todos listos». Pasadas 6 horas, empieza una sala nueva.
- En la sala ya se descargan los juegos. Si aun así falta un trozo porque se ha publicado otra versión, la página se recarga sola una vez.

## Código

- `src/partida/reglas.ts`: todo lo anterior, en una función pura `reducir(partida, accion)`. Sin red, sin reloj y sin página.
- `src/partida/tipos.ts`: lo que viaja y lo que se guarda.
- `src/red/`: la sala por WebRTC, traída de Scoreboards, donde ya está probada.
- `src/juegos/`: un archivo por juego con la forma de `tipos.ts`, y `catalogo.ts`, que dice cuáles hay y los descarga cuando tocan.
- `src/personaje/`: los ocho hechos y el creador. El móvil dibuja el personaje una vez y manda a la pantalla dos imágenes WebP (quieto y saltando).

Para añadir un juego basta con su archivo y una línea en el catálogo.
