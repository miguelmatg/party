# Juegos propios de las batallas

Solo salen en las batallas del tablero. Al elegir el juego de una batalla, la mitad de las veces es uno de estos que valga para el formato, y la otra mitad uno de los normales. Entre los que valen, no se repite hasta que han salido todos.

Son de elegir en secreto o de aguantar juntos, así que el resultado depende de lo que hacen los dos equipos. Por eso no usan `nota`: los resuelve la pantalla con todas las jugadas.

## Lo que se añade a un juego

```ts
// src/juegos/tipos.ts
export type Formato = '1v1' | '1v2' | '1v3' | '2v2';
/** El papel de cada uno en un duelo. equipo 0 es el de quien va solo, o el de quien cayó en la casilla. */
export interface Papel { equipo: 0 | 1; indice: number; tamanos: [number, number] }
export interface JugadaDuelo<J> { id: string; papel: Papel; jugada: J | null }
export interface Desenlace { gana: 0 | 1; textos: Record<string, string> }   // texto de cada uno
// En Juego, opcionales:
resolver?(jugadas: JugadaDuelo<Jugada>[], reto: Reto): Desenlace;             // pura
/** La pantalla lo enseña al empezar `resultado`, antes de las tarjetas. */
Revelado?: ComponentType<{ reto: Reto; jugadas: (JugadaDuelo<Jugada> & { nombre: string; imagen: string })[]; desenlace: Desenlace }>;
revelado?(jugadas: JugadaDuelo<Jugada>[], reto: Reto): number;                // cuánto dura, en ms
// En PropsMovil: papel?: Papel
// En PropsPantalla: equipos?: [{ id; nombre; imagen }[], { id; nombre; imagen }[]]
// `vivo` en un duelo lo puede mandar cualquier participante; `oye(d, id)` recibe quién.
```

- `src/juegos/catalogo.ts`: `DUELOS: (FichaJuego & { formatos: Formato[] })[]`, aparte de `JUEGOS`. No salen en «Cuáles» ni en Party.
- Un juego con `resolver` no usa `nota` ni puestos: gana el equipo que dice `resolver`. Si no ha mandado nada nadie, la batalla queda en nada.
- Mientras dura el revelado, los móviles enseñan «Mira la pantalla» y no dicen quién ha ganado, y «Seguir» no aparece. Si la pantalla se recarga, no se repite.

## Penaltis (`penaltis`, #2e8b57) · 1v1, 1v2, 1v3

El equipo 0 para; los demás tiran. Cinco penaltis, repartidos por turnos entre quienes tiran.

- **Móvil**: una portería con tres huecos: izquierda, centro y derecha. Quien tira elige dónde va cada uno de sus tiros; quien para, adónde se lanza en los cinco. 20 s. Lo que falte sale del reto, al azar.
- **Gana** quien para si detiene 2 o más (el 54 % de las veces si todos eligen al azar).
- **Revelado**: los cinco tiros, uno a uno, unos 2 s cada uno: quien tira corre, el balón vuela, el portero se lanza, «¡Gol!» o «¡Parada!», y el marcador. Se corta en cuanto está decidido.
- **Texto**: «Ha parado 2», «1 gol de 2».

## Escondite (`escondite`, #7a5bb5) · 1v1, 1v2, 1v3

Nueve sitios del pueblo en una rejilla de 3×3: barril, carro, arbusto, pozo, puerta, tenderete, baúl, columna y caseta.

- El equipo 0 elige dónde se esconde. Quienes buscan eligen dónde miran: 4 sitios si es uno solo; si son más, 5 entre todos (3 y 2, o 2, 2 y 1), y a cada uno su papel le dice cuántos.
- **Gana** quien se esconde si nadie ha mirado en su sitio.
- **Móvil**: la rejilla con los dibujos. 15 s. Lo que falte, al azar del reto.
- **Revelado**: se abren de uno en uno los sitios mirados, con quién miraba, y al final sale de donde estaba. Si lo encuentran, ese se abre el último. El temblor largo no delata: sale también en la última mirada y en otra anterior, que decide la semilla.

## La soga (`soga`, #c9622b) · 1v1, 2v2

- **Móvil**: una cuerda y un aro que late al ritmo. Hay que tocar cuando el aro se cierra. 15 s, acelerando de 90 a 150 pulsos. Cada toque a tiempo tira; fuera de tiempo, resbala. Tocar sin parar no sirve.
- **Jugada**: `{ fuerza }`, de 0 a 100. **Gana** el equipo con más fuerza media; si empatan, el de quien cayó en la casilla.
- **Pantalla**: a toda pantalla, con público de papel: los dos equipos tirando de una cuerda sobre un charco, que se mueve en vivo según los toques que llegan. Al acabar, el que pierde cae al charco (eso es el revelado, 2,5 s).
- **Ayuda**: el margen para acertar es 1,6 veces más ancho (176 ms en vez de 110), y cada resbalón resta más, para que tocar a ritmo fijo no pase de 40.
- Quien sale de la sala no cuenta en la media de su equipo. Si un móvil no llega a mandar su jugada (bloqueado), cuenta la última fuerza que mandó en vivo.
- **Práctica**: el mismo aro, sin límite.
- Música callada: el ritmo es el del aro. El móvil da un golpe suave en cada pulso.

## Vaqueros (`vaqueros`, #a5522d) · 1v1

- **Reto**: `{ esperas, amagos }`: tres esperas por equipo, 1600-4200 ms, distintas: mirar el otro móvil no ayuda. Desde `vez` 1, un amago por duelo (gallina o planta rodadora), entre 600 ms y 700 antes de la señal.
- **Móvil**: tres duelos de 5500 ms. Un cactus; la señal llena la escena con una campana amarilla y «¡YA!», sin vibrar. Al tocar sale su tiempo.
- **Medida**: desde el cuadro que pinta la señal; tras recargar, o si ese cuadro llega más de 100 ms tarde (móvil dormido), desde la hora prevista. Pasados los 1300 ms, tocar apunta 1300. Un toque por duelo; antes de 100 ms, adelantado.
- **Jugada**: tres enteros: −1 (adelantado) o 100-1300 (1300: sin tocar). Sin toques, `null`.
- **Resolver**: si solo un equipo ha jugado, gana (los duelos son suyos); si no, adelantarse pierde; si no, gana el menor. ≤15 ms o dos adelantados: tablas. Más duelos gana; después, menor suma (−1 y `null` valen 1300); después, equipo 0.
- **Texto**: «2 duelos · 0,28 s» o «Siempre se adelanta».
- **Ayuda**: manda `máx(240, redondeo(0,65·ms))` y perdona el primer adelanto. Con 310±50 y 520±110 ms, la niña gana el 29 % (sin ayuda, casi 0).
- **Límite**: 20 s; entrega a los 16,5. **Guarda**: toques y perdón.
- **Pantalla**: los dos de espaldas, sin señal. Marca: «Duelo 2». Sin música (`SIN_MUSICA`).
- **Revelado**: 1 s, 2,4 por duelo y 2 de final; se corta con dos ganados. Balas de corcho: el perdedor pierde sombrero y pantalones; al adelantado le sale una flor. Suenan `ya`, `toque`, `pierde` y `copa`.
- **Demo**: señal y toque (✓); toque antes, flor (✗).
- **Frase**: «Toca al salir la campana. ¡No te adelantes!»

Lo común de esta tanda (ancho, toques, semillas, práctica), en [minijuegos](minijuegos.md).
