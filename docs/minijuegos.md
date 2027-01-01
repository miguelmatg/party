# Minijuegos: cómo es cada uno

Todos tienen la forma de `src/juegos/tipos.ts` y dos archivos: `<id>-reglas.ts` (sin página, con pruebas en `tests/`) e `<id>.tsx` con su `.css`. Modelo a seguir: `en-punto`.

## Normas comunes

- El reto es el mismo para todos, pequeño, serializable en JSON y sale entero de `azar` y `vez`. Lo que haya que dibujar se calcula a partir del reto.
- El reloj es el de cada aparato y empieza al montarse, justo tras el «¡Ya!». La red no da ventaja.
- Recargar el móvil no regala otra oportunidad: cuándo empezó y lo que ya se ha hecho se guarda con `src/juegos/guardado.ts`.
- `alTerminar` se llama una sola vez. `null` es quedarse sin puntos.
- Con `practica`, se puede repetir sin límite y no depende de la pantalla grande.
- `valida` no se fía de nada: tipos, longitudes y rangos.
- Textos cortos, en español y sin explicar lo que ya se ve. Se tiene que entender sin leer.
- Rendimiento: solo `transform` y `opacity`, en px, nada de `filter` ni sombras animadas, ningún repintado de toda la pantalla por cuadro. Funciona en Chromium 63 (sin `gap` en flex, `inset`, `aspect-ratio`, `.at()`, `clamp()` ni `import.meta`).
- Móvil desde 320×568 sin desplazarse; pantalla grande de 960×540 a 1920×1080, y vertical (800×1280).

## En punto (`en-punto`)

Parar el reloj justo en los segundos pedidos.

- **Reto**: un número de segundos: la primera vez, 10; después, de 5 a 15 sin repetir el anterior.
- **Móvil**: el reloj corre y al rato se esconde (con ayuda, más tarde). Un botón, «¡Para!». Sin pararlo, se acaba solo 3 s después de la hora.
- **Jugada**: los milisegundos. **Nota**: la distancia a lo pedido, en centésimas. **Texto**: «9,82 segundos».
- **Pasarse es nulo** (`nula`): «Se pasa: 10,34 segundos». En el móvil, «Te has pasado 0,34: no vale». La frase lo avisa: «Si te pasas, no vale».

## Mitad y mitad (`mitad`, #2f6fed)

Cortar tres cosas por la mitad con un trazo del dedo. Gana quien reparte mejor.

- **Reto**: `{ formas: [n, n, n] }`, tres formas distintas de un catálogo de 12, de fácil a difícil (tortilla, queso, sandía, pizza a la que le falta un trozo; zanahoria, pera, pez, seta; luna, nube, bota, jamón), cada una con un giro (`giros`). Al repetir el juego en la misma partida salen otras. La práctica usa otras, nunca las del reto.
- **Jugada**: `[a, b, c]`, el porcentaje del lado menor en cada corte, con un decimal, de 0 a 50. Un corte no hecho cuenta 0.
- **Nota**: la suma de lo que falta hasta 50, en décimas enteras.
- **Texto**: «49,2, 47,0 y 50,0».
- **Móvil**: la forma grande; se arrastra y se ve la línea. Al soltar, si la línea cruza la forma de lado a lado (se alarga sola hasta los bordes), se corta: los dos trozos se separan con su porcentaje. Tras 1,6 s pasa a la siguiente. Un trazo muy corto o que no toca la forma no gasta el corte. El área se calcula recortando el polígono, no contando píxeles.
- **Ayuda**: se ve un punto en el centro de la forma; una línea que pasa por él reparte casi por igual.
- **Límite**: 45 s. Cada corte tiene 12 s; si al acabarse hay un trazo válido a medias, se corta por donde va; si no, cuenta 0 y pasa a la siguiente.
- **Pantalla**: las tres formas del reto en grande y la frase, con un trazo de puntos animado que no señala el corte bueno.

## El rebaño (`rebano`, #4f9a3d)

Pasan ovejas por la pantalla grande. Hay que decir cuántas eran.

- **Reto**: `{ n, semilla, negras }`. `n` de 11 a 24; la primera vez, de 8 a 18. Desde la segunda vez, `negras` puede ser mayor que 0: esas son las que hay que contar (de 5 a 10) entre las blancas, y la frase lo dice antes de empezar.
- **Animación**: 11 s en total, las ovejas entran escalonadas, a distintas alturas, tamaños y velocidades y desde los dos lados, y se tapan un poco entre ellas. Ninguna queda tapada del todo todo el rato. Todas han salido al acabar.
- **Móvil**: mientras pasan, «Mira la pantalla». Después, un teclado de números grande. Se confirma con «Eso es». No se puede ir contando a toques mientras pasan.
- **Jugada**: `{ n, ms }`, lo dicho y lo que ha tardado en contestar desde que sale el teclado.
- **Nota**: primero la diferencia; con la misma, gana el más rápido, en décimas de segundo.
- **Texto**: «Ha dicho 14, eran 15»; exacto: «¡Las 15!».
- **Ayuda**: en vez del teclado, tres números seguidos para elegir, uno de ellos el bueno (cae en cualquiera de los tres sitios). A cambio, se suman 2 s a su tiempo.
- **Límite**: la animación más 15 s para contestar y un margen.
- **Práctica**: un rebaño pequeño (de 3 a 6) pasa por el propio móvil, y luego el teclado. Dice si acierta.
- **Pantalla**: un prado que ocupa toda la escena. Al acabar, «¿Cuántas eran?» en grande.

## La mecha (`mecha`, #e2572b)

El premio sube mientras arde la mecha. Hay que plantarse antes de que explote. Son tres mechas y se suman.

- **Reto**: `{ mechas: [ms, ms, ms] }`, cuándo explota cada una, de 3 a 14 s, sin patrón. Entre una y otra, 2,5 s.
- **Premio**: crece cada vez más deprisa: `redondeo(s + s²/4)`, con `s` en segundos.
- **Móvil**: el premio subiendo y un botón enorme, «¡Me planto!». Al plantarse se queda el premio y espera viendo la mecha; mientras el premio es 0, no se puede. Si explota antes, 0 en esa. Arriba, lo que lleva en total y qué mecha es (1 de 3).
- **Jugada**: `[a, b, c]`, el premio de cada mecha. Se manda al acabar la tercera. Si la suma es 0, `null`, con el texto «¡Pum, pum, pum!».
- **Nota**: la suma en negativo.
- **Texto**: «42 (12, 0 y 30)».
- **Ayuda**: si explota, se lleva un cuarto del premio en vez de nada.
- **Límite**: lo que dura todo más 6 s.
- **Práctica**: una mecha suelta, y «Otra vez».
- **Pantalla**: la bomba con la chispa, el premio en enorme y la explosión a la vez que en los móviles. Lo que se ve de la mecha no delata cuánto queda.

## Eco (`eco`, #0e7c7b)

Repetir una serie de colores y sonidos que crece. Gana quien llega más lejos.

- **Reto**: `{ serie: number[] }`, 12 números de 0 a 3, sin tres iguales seguidos. Cada móvil cambia los colores de sitio a su manera (guardado para la partida): misma dificultad y no sirve mirar al de al lado.
- **Juego**: empieza con 3 y cada acierto suma uno, hasta 12. Las notas van de 0,55 s a 0,3 s según crece. Un fallo acaba el juego.
- **Móvil**: cuatro tambores de feria grandes (rojo, amarillo, azul y verde, cada uno con su dibujo para no depender del color) que se iluminan y suenan. Debajo, «Escucha» o «Te toca» y la longitud. Con 8 s sin tocar, acaba.
- **Cortes** (móvil bloqueado o recarga): en «Te toca» se sigue donde estaba, sin enseñar la serie; los 8 s corren igual, con 4 s de margen. Si se estaba enseñando, se enseña otra vez solo una vez por longitud; a la segunda cuenta como fallo.
- **Sonido**: osciladores de Web Audio, flojos, que se despiertan con el primer toque; un botón los apaga y se recuerda. Sin Web Audio se juega igual. Vibración corta donde la haya.
- **Jugada**: `{ n, ms }`: la serie más larga acertada (0 si ni la primera: `null`, «Ni la primera») y lo que ha tardado en repetir las acertadas.
- **Nota**: primero la más larga; con la misma, quien ha tardado menos, en décimas.
- **Texto**: «Ha llegado a 7».
- **Ayuda**: notas más despacio (×1,5) y un fallo perdonado: la serie se repite una vez.
- **Límite**: 110 s en total; a los 100 s el móvil entrega lo conseguido.
- **Práctica**: desde 2, sin fin, con otra serie.
- **Pantalla**: los cuatro tambores en un escenario, tocando solos un ritmo que no es la serie. En cada personaje, por cuánto va.

## Calcado (`calcado`, #c2307a)

Ver un dibujo tres segundos y repetirlo de memoria. Gana el más parecido.

- **Reto**: `{ dibujo, espejo }`, uno de unos 14 dibujos de línea hechos para esto (casa, pez, barco, cara de gato, flor, cohete…), con 3 a 8 trazos. Al repetir salen otros.
- **Móvil**: el dibujo 3 s con una barra que se vacía; luego el papel en blanco y 25 s para dibujar, con «Deshacer» y «Ya está». Al acabar, el suyo y el modelo superpuestos, con el parecido.
- **Jugada**: `{ trazos }`, simplificados, como mucho 1200 números. Sin dibujar nada, `null`, «En blanco».
- **Parecido**: lo calcula la pantalla, de 0 a 100. Se ajusta posición y tamaño, y un giro de hasta 10°; se mide en los dos sentidos: cuánto del modelo está dibujado y cuánto de lo dibujado es del modelo, repartiendo puntos por longitud. Repasar una línea no resta; olvidarla, sí. El modelo da 100; calcado con pulso tembloroso, más de 80; un garabato que lo llena todo, menos de 35; otro dibujo distinto, menos de 55.
- **Nota**: el parecido en negativo, sin decimales. **Texto**: «87 % igual».
- **Ayuda**: lo ve 6 s y quedan unos puntos de guía en el papel.
- **Límite**: lo que ve más 25 s más 5 s de margen.
- **Práctica**: lo mismo con otro dibujo.
- **Pantalla**: un caballete con un lienzo tapado. El modelo no sale. En el resultado, la miniatura de cada uno en su tarjeta.

## Mini garabatos (`garabatos`, #8a5a2b)

Uno dibuja en su móvil y sale en la pantalla grande. Los demás aciertan qué es.

- **Quién dibuja**: el protagonista del turno, quien menos veces lo haya sido en la partida. Se dice en la prueba. Hacen falta 3 jugadores.
- **Reto**: `{ palabra, opciones }`: la palabra y 6 opciones del mismo grupo para la ayuda. Unas 180 palabras en total, todas fáciles de dibujar y de reconocer.
- **Dibujante**: el papel, 6 colores, 2 grosores, «Deshacer» y «Borrar todo», y arriba qué tiene que dibujar. Lo que dibuja sale en la pantalla mientras lo hace.
- **Los demás** escriben: con la primera letra sale debajo una lista, de toda la lista de palabras, que se filtra con cada letra (por el principio de cualquier palabra, sin tildes ni mayúsculas ni artículo, hasta 6). Se toca la que sea; Intro elige si solo queda una. Sin escribir no hay lista. Si fallan, esa se quita y no pueden tocar en 4 s; cada fallo, 2 s más (6, 8…). Los alias llevan a su palabra («bicicleta» → bici, «platillo volante» → ovni). Con el teclado abierto se quita lo de alrededor y, en la práctica, la muestra se encoge o se oculta (`visualViewport`; en `index.html`, `interactive-widget=resizes-content`).
- **Solo puntúa el primero que acierta** (`soloElPrimero`): ahí se acaba. Los demás, 0: «No lo ha acertado».
- **Jugada** de quien adivina: `{ ms }` desde el «¡Ya!». Si no acierta, `null`. **Nota**: los milisegundos, en décimas. **Texto**: «Acierta en 12,3 s».
- **Dibujante**: se lleva lo mismo que quien acierte («Dibujaba un pez»). Si no acierta nadie, nada («Nadie ha acertado: un pez»).
- **Ayuda**: en vez de escribir, 6 palabras en botones, que se abren a los 6 s para que no valga tocar a ciegas. Fallar cuesta el doble: 8 s, 12, 16… Si dibuja, igual que todos.
- **Límite**: 45 s, más 3 s de margen.
- **Práctica**: quien dibuja prueba el papel con otra palabra; los demás adivinan un dibujo que se traza solo en su móvil.
- **Pantalla**: el papel en grande sobre un marco de madera, y quién dibuja.

## Comunes de Frena, Moscas, Laberinto, El intruso, La menos pensada y Vaqueros

- `W`: ancho útil, máx. 360 px (288 en móvil de 320). Escena ≤1,25 W de alto; juego entero ≤440 px. Solo cuenta el primer dedo; en iOS 12, `touchstart` con `preventDefault`.
- Posiciones y aciertos salen del instante del toque, no de los cuadros: igual a 60 y 120 Hz.
- `recordado` guarda `desde` y lo indicado; tras recargar, el reloj sigue.
- Semilla: mulberry32, como `rebano`. Práctica, sin fin y nunca con el reto: un intento, seis bichos, 3×4, tableros 3×3, una ronda contra tres muñecos, un duelo. «Entero»: finito.
- La pantalla no da pistas. Sonidos no citados: solo el `hecho` habitual.
- Las cuentas de ayuda parten de tiempos supuestos: ajustar jugando.
- Sin corregir: el retraso táctil de cada móvil (pesa en Vaqueros) y el tamaño de pantalla, que `W` acota.

## Frena (`frena`, #d9482b)

- **Reto**: `{ v, s, salidas: [d, d, d] }`: velocidad (m/s), derrape (m) y distancias al borde (26-34, distintas). `vez` 0: v 10, s 3. Después, v 10-14 y suelo al azar: seco (s 3), mojado (5) o hielo (7), igual en los tres intentos.
- **Móvil**: carretera de lado, 40 m = `W`, borde en el 36; coche de 5 m con gallina al volante. A los 600 ms arranca solo. Botón enorme, «¡Frena!». Tras parar o caer, 1400 ms y el siguiente. Arriba, los tres resultados.
- **Cuenta**: frenando en `t`, el morro queda a `d − v·t − s`, tras `2s/v` segundos. Negativo o sin frenar: cae.
- **Gracia**: a menos de 1 m el coche se balancea y la gallina se tapa los ojos; si cae, flota un instante y abre el paracaídas.
- **Jugada**: `[a, b, c]`: `null` (caída) o entero de 0 a 3400 cm. Tres `null`: **nula**, «Tres veces al barranco».
- **Nota**: el menor. **Texto**: «A 42 cm».
- **Ayuda**: velocidad ×0,65 y raya que, pisada a tiempo, deja a 1 m. Con errores de 50 y 130 ms, la niña gana el 33 % (sin ayuda, 23 %).
- **Límite**: 28 s. **Guarda**: frenadas.
- **Pantalla**: barranco y suelo; el coche asoma y recula. Marca: «A 42 cm».
- **Demo**: toca y para al borde (✓); otro cae (✗).
- **Frase**: «Frena junto al barranco. Si te caes, no vale.»

## Moscas (`moscas`, #6b8e23)

- **Reto**: `{ semilla, abejas, lugar }`. 35 bichos, 4 abejas (`vez` 0) u 8. `lugar = vez % 3`: tarta, sandía, calva del alcalde.
- **Bichos**: 12 sitios (3×4). El `i` sale a `400 + 530·i` ms y dura de 1600 bajando a 1000 (900 desde `vez` 1). Sitio al azar entre los libres, contando la duración con ayuda: iguales para todos. Sin abejas entre los tres primeros ni seguidas.
- **Móvil**: 20 s. Tocar baja el matamoscas; acierta a ≤0,11 W. 250 ms entre golpes. Abeja amarilla a rayas; mosca negra de ojos rojos. La abeja no pica sus primeros 150 ms.
- **Gracia**: mosca plana con la lengua fuera; la abeja hincha la mano, que no pega en 1 s.
- **Jugada**: `{ moscas, abejas, ms }`: enteros 0-31, 0-8 y 0-2400 (media desde que sale cada mosca). Sin moscas: `null`, «Ni una».
- **Nota**: `−(moscas − 2·abejas)·1000 + redondeo(ms/10)`.
- **Texto**: «18 moscas» o «16 puntos · 18 moscas, 1 abeja».
- **Ayuda**: duran ×1,5, radio 0,15 W, hinchazón 0,5 s. Supuesto, de 27-31: adulto 24; niña, de 13 a 20.
- **Límite**: 23 s. **Guarda**: índices golpeados, `suma` de ms y fin del castigo.
- **Pantalla**: el `lugar` con otras moscas. Marca: los puntos.
- **Demo**: golpe a mosca (✓) y a abeja (✗).
- **Frase**: «Aplasta moscas. ¡A la abeja, no!»

## Laberinto (`laberinto`, #b8741a)

- **Reto**: `{ c, f, semilla }`: 4×5 (`vez` 0) o 5×6. Sin bucles; sale de una esquina al azar y acaba en la casilla más lejana. Se sortea hasta tener camino de 8-11 casillas (13-18 en 5×6); tras 200, el más cercano.
- **Móvil**: un queso redondo entre setos y un ratón en la meta. Sigue el movimiento del dedo, apoyado donde sea: no lo tapa. Soltar no penaliza. En casillas: queso de radio 0,17; medio seto, 0,06.
- **Choque**: se comprueba cada 0,1 casillas del gesto: no se atraviesa. Vuelve a la última bandera (cada 4 casillas) y hay que apoyar otra vez.
- **Gracia**: cada choque le quita un mordisco, de adorno; el ratón se lo zampa con servilleta.
- **Jugada**: `{ ms, avance }`, enteros 0-30000 y 0-100 (100: llega; si no, lo más lejos del camino). Avance 0: `null`.
- **Nota**: si llega, `redondeo(ms/100)`; si no, `1000000 − avance`.
- **Texto**: «12,3 segundos» o «Se queda al 70 %».
- **Ayuda**: camino de migas, radio de choque 0,10 y bandera en cada casilla. Supuesto: adulto 8-12 s; niña, de más de 30 a 12-18.
- **Límite**: 33 s; el móvil entrega a los 30. **Guarda**: bandera y avance.
- **Pantalla**: otro laberinto, con el ratón esperando. Marca: «70 %».
- **Demo**: el dedo arrastra, roza, vuelve y llega.
- **Frase**: «Lleva el queso al ratón sin tocar los setos.»

## El intruso (`intruso`, #6a4fc4)

- **Reto**: `{ semilla, vez }`. Salen 30 tableros: dibujo (gallina, botijo, farol, pez, bota, sombrero, queso, gato, tambor, flor), cambio (del revés, le falta algo, le sobra algo, otra postura) y sitio. Dibujo distinto en tres seguidos. Nunca solo color; diferencia ≥8 px en casilla de 57.
- **Tamaño**: 3×3, dos de 4×4 y luego 5×5; desde `vez` 1, sin el 3×3.
- **Móvil**: 25 s. Cada móvil gira o refleja el orden de las casillas: no sirve copiar. Acierto: 400 ms y otro. Fallo: 1,5 s sin tocar, mismo tablero.
- **Gracia**: al pillarlo se le cae el bigote postizo y huye con una maleta.
- **Jugada**: `{ n, ms }`, enteros 0-30 y 0-25000 (último acierto). `n` 0: `null`, «Ni uno».
- **Nota**: `−n·1000 + redondeo(ms/100)`. **Texto**: «9 intrusos».
- **Ayuda**: siempre 3×3; a los 4 s el intruso se mueve. Supuesto: adulto 8; niña, de 5 a 7.
- **Límite**: 28 s. **Guarda**: `n`, `ms`, giro, inicio del tablero y fin del castigo.
- **Pantalla**: rueda de reconocimiento de gallinas. Marca: «Van 6».
- **Demo**: el dedo toca el raro y este huye.
- **Frase**: «Uno es distinto. ¡Tócalo!»

## La menos pensada (`menos`, #c98a00), `minimo: 3`

- **Reto**: `{ valores }`, 5 rondas × 3 puertas. `vez` 0: todo 1, y 2 en la quinta. Después, en cada ronda una puerta al azar vale 2.
- **Móvil**: puertas roja (sol), azul (pez) y verde (herradura) con sus estrellas. Se eligen las cinco rondas seguidas; «Borrar» y «¡Listo!». 15 s; lo que falte, al azar.
- **Jugada**: cinco enteros 0-2. Sin elegir nada, `null`.
- **Cada ronda**: cobra quien esté en la puerta con menos gente, sin contar las vacías; si empatan puertas, todas. Si todos van a la misma, nadie.
- **Nota**: `−estrellas`; si todos tienen 0, nadie puntúa. Primer puesto empatado: 22-37 %. **Texto**: «4 estrellas».
- **Ayuda**: un dado que elige. Al azar gana lo justo: 33 % entre tres.
- **Límite**: 18 s. **Guarda**: elecciones, también las sorteadas, y «¡Listo!».
- **Pantalla**: puertas cerradas que tiemblan. Marca: «3 de 5».
- **Revelado**: 14,5 s: entrada 1; cinco rondas de 2,4; final 1,5. Van a sus puertas; en la buena llueven estrellas, en las otras los echa una cabra. Suenan `cuenta`, `gana`/`pierde` y `copa`.
- **Demo**: dos a una puerta, uno a otra: ese cobra.
- **Frase**: «Ve a la puerta con menos gente.»
