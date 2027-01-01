# Tanda 2: seis juegos

## Comunes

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
- **Texto**: «18 moscas» o «16: 18 moscas, 1 abeja».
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

## Vaqueros (`vaqueros`, #a5522d), en `DUELOS`, `['1v1']`

- **Reto**: `{ esperas, amagos }`: tres esperas por equipo, 1600-4200 ms, distintas: mirar el otro móvil no ayuda. Desde `vez` 1, un amago por duelo (gallina o planta rodadora), entre 600 ms y 700 antes de la señal.
- **Móvil**: tres duelos de 5500 ms. Un cactus; la señal llena la escena con una campana amarilla y «¡YA!», sin vibrar. Al tocar sale su tiempo.
- **Medida**: desde el cuadro que pinta la señal; tras recargar, desde la hora prevista. Un toque por duelo; antes de 100 ms, adelantado.
- **Jugada**: tres enteros: −1 (adelantado) o 100-1300 (1300: sin tocar). Sin toques, `null`.
- **Resolver**: adelantarse pierde; si no, gana el menor. ≤15 ms o dos adelantados: tablas. Más duelos gana; después, menor suma (−1 y `null` valen 1300); después, equipo 0.
- **Texto**: «2 duelos · 0,28 s» o «Siempre se adelanta».
- **Ayuda**: manda `máx(240, redondeo(0,65·ms))` y perdona el primer adelanto. Con 310±50 y 520±110 ms, la niña gana el 29 % (sin ayuda, casi 0).
- **Límite**: 20 s; entrega a los 16,5. **Guarda**: toques y perdón.
- **Pantalla**: los dos de espaldas, sin señal. Marca: «Duelo 2». Sin música (`SIN_MUSICA`).
- **Revelado**: 1 s, 2,4 por duelo y 2 de final; se corta con dos ganados. Balas de corcho: el perdedor pierde sombrero y pantalones; al adelantado le sale una flor. Suenan `ya`, `toque`, `pierde` y `copa`.
- **Demo**: señal y toque (✓); toque antes, flor (✗).
- **Frase**: «Toca al salir la campana. ¡No te adelantes!»

## Único cambio de motor: `conjunta`

```ts
// tipos.ts, opcionales en Juego. nota null: no puntúa.
conjunta?(jugadas: { id: string; jugada: Jugada }[], reto: Reto): Record<string, { nota: number | null; texto: string }>;
RevelaTodos?: ComponentType<{ reto: Reto; jugadas: { id: string; jugada: Jugada; nombre: string; imagen: string }[] }>;
revelaTodosMs?: number;
```

- `reglas.ts`: `puntuar` la llama una vez con las jugadas válidas y usa su nota y texto. Con alguna jugada, `turno.revela = revelaTodosMs`. Ampliar `ReglasDeJuego`.
- `escenas.tsx`: `Revelacion` pinta `RevelaTodos`. `Pantalla.tsx` y `Mando.tsx` ya entienden `revela`.
- **Batallas**: nada cambia; `minimo: 3` ya excluye `menos`. Los cuatro primeros valen en todos los formatos.
