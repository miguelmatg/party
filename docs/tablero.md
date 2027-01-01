# Modo Tablero: cómo está pensado

Un circuito de 30 casillas (`src/tablero/pueblo.ts`). Por turnos, cada uno tira dos dados y su personaje avanza. Al acabar la ronda, un minijuego de todos. Gana quien llega primero a las copas acordadas (1, 2 o 3).

## Fases

`sala` → `tirada` → `mueve` → (`batalla`: `prueba` → `cuenta` → `juego` → `resultado`) → `tirada` del siguiente … → fin de ronda: `prueba` → `cuenta` → `juego` → `resultado` → `tirada` … → `final`

- **tirada**: el móvil de quien tiene el turno enseña «¡Tira!». Si no tira en 25 s, tira la pantalla por él. Si está desconectado, a los 8 s se le salta.
- **mueve**: las reglas calculan de una vez todo lo que pasa (`pasos`) y el estado ya queda como acaba. La pantalla solo lo anima y avisa con `finMueve`. Si la pantalla se recarga aquí, no se anima: se sigue.
- **batalla**: usa las mismas fases de los minijuegos. Quien no participa queda en `espera` y puede votar mientras dura la `prueba`.

## Reglas

- Se empieza en la Salida con 10 monedas. Las monedas son `puntos` y nunca bajan de 0.
- **Salida**: +10 cada vez que se pasa o se cae, andando hacia delante.
- **Copa**: hay una a la vista en una casilla que no es la Salida. Quien pasa o cae en ella andando hacia delante con 30 monedas o más la compra solo, una por tirada, y la copa se va a otra casilla, a 6 o más por delante de quien la compra. Al comprar la última que hace falta, el movimiento acaba ahí y se pasa a `final`.
- **Monedas** +5. **Pierdes** −5. **Vacía**, nada.
- **Avanza** y **Retrocede**: 3 casillas, y pasa lo de la nueva casilla. Hacia atrás no se cobra la Salida ni se compra la copa. No se encadenan dos.
- **Sorpresa**, una al azar: `robar` (5 monedas a quien más tiene de los demás), `lluvia` (+3 a todos), `copa` (se muda), `cambio` (se cambia el sitio con otro al azar; no pasa nada más).
- **Batalla**: formato al azar de los que se pueden con los conectados: 1 contra 1, 1 contra 2, 1 contra 3, 2 contra 2. Quien cae siempre entra. Con uno solo conectado no hay batalla. Juego al azar de los encendidos que valgan (sin protagonista ni mínimo; si no queda ninguno, cualquiera que valga). Gana el equipo con mejor puesto medio; si empatan, el que tiene al mejor. En 1 contra 2, si empatan en puesto medio (quien va solo queda segundo) decide la nota: gana quien va solo si la suya es igual o mejor que la media de la pareja (así gana cerca de la mitad de las veces). Ganadores +10 cada uno, perdedores −5. Quien acertó el voto, +2. Si nadie termina, nadie gana ni pierde.
- **Fin de ronda**: cuando han tirado todos. Monedas por puesto como en Party (10, 7, 5, 3, 2, 1 y +2 con ayudas). Ese puesto es el orden de tirada de la ronda siguiente. La primera ronda, al azar. Los minijuegos no se repiten hasta que han salido todos los encendidos.
- **Quien entra a mitad** sale de la Salida con 10 monedas y tira el último. Quien sale se quita del orden; si era su turno, pasa al siguiente.
- **Final**: gana quien tiene las copas; los demás, por copas y luego por monedas.

## Bingo

- Al empezar, cada casilla menos la Salida recibe un número del 1 al 10, repartidos por igual.
- Cada jugador tiene un cartón de números distintos: 3 con 2 o 3 jugadores, 4 con 4 o 5, 6 desde 6.
- Al acabar cada movimiento se canta el número de la casilla donde se ha quedado (y el de la casilla de paso, si fue Avanza o Retrocede).
- Cada uno toca en su móvil los números cantados que tiene. Los no cantados no se pueden marcar.
- «¡Bingo!» con todo marcado: +10 y cartones nuevos para todos, sin números cantados. Sin tenerlo: no puede cantar hasta que alguien vuelva a tirar. Solo en `tirada` y `mueve`.
- Con ayudas: se marca solo, y canta solo a los 3 s de completarlo, contados cuando ya no anda ninguna ficha (en `tirada`).

## Lo que viaja y se guarda

```ts
// src/tablero/tipos.ts
export type Modo = 'party' | 'tablero';
export interface Carton { numeros: number[]; marcados: number[]; bloqueado: boolean }
export interface Ficha { casilla: number; copas: number; carton: Carton }
export type Sorpresa = 'robar' | 'lluvia' | 'copa' | 'cambio';
/** Lo que la pantalla anima, en orden. */
export type Paso =
  | { t: 'dados'; a: number; b: number }
  | { t: 'anda'; id: string; de: number; n: number }          // n casillas; negativo hacia atrás
  | { t: 'cae'; casilla: number }
  | { t: 'monedas'; id: string; n: number; total: number }    // n puede ser negativo
  | { t: 'copa'; id: string; casilla: number; total: number } // la compra
  | { t: 'mudanza'; a: number }                                // la copa nueva
  | { t: 'sorpresa'; cual: Sorpresa; otro?: string }
  | { t: 'cambio'; a: string; b: string }
  | { t: 'batalla' };
export interface Batalla { equipos: [string[], string[]]; votos: Record<string, 0 | 1>; gana?: 0 | 1 | null }
export interface Tablero {
  meta: number;              // copas para ganar
  ronda: number;             // desde 1
  orden: string[];           // de esta ronda
  turnoDe: number;           // posición en `orden`
  tirada: number;            // sube con cada tirada: los mensajes viejos no valen
  copa: number;              // casilla
  numeros: number[];         // por casilla; 0 en la Salida
  cantados: number[];
  ultimo: number[];          // los cantados en la última tirada
  fichas: Record<string, Ficha>;
  pasos: Paso[];             // de la tirada en curso o la última
  batalla: Batalla | null;
  bingo: { id: string; tirada: number } | null; // el último cantado, para anunciarlo
}
```

- `Partida` y `Vista` llevan `modo`, `copas` (1, 2 o 3, elegidas en la sala) y `tab: Tablero | null` (null fuera del tablero). A cada móvil le llega `tab` entero.
- Del móvil: `{t:'modo', modo}`, `{t:'copas', copas}` (máster, en la sala), `{t:'tirar', tirada}`, `{t:'voto', equipo, tirada}`, `{t:'marcar', numero}`, `{t:'bingo'}`.
- De la pantalla: `{t:'tirarSolo', tirada}`, `{t:'finMueve', tirada}`, `{t:'bingoSolo', id}`.
- En `resultado`, el máster toca «Seguir» y se vuelve a `tirada`.

## Pantalla

`src/tablero/Escena.tsx` monta la escena del tablero en `tirada` y `mueve` con `Vista.ts`, y no se desmonta entre las dos.

- **tirada**: el mapa entero unos segundos y luego cerca de quien tira, con «Tira Ana» en grande.
- **mueve**: dos dados que ruedan y enseñan el resultado, la ficha salta casilla a casilla con la cámara detrás, y cada paso tiene su gesto: monedas que suben o caen con su número, la copa que se compra con confeti, la ruleta de la Sorpresa, los dos que se cambian, el cartel de batalla.
- **Marcador**: fijo a un lado (abajo en vertical): cara, nombre, copas y monedas, en el orden de tirada y con quien tira señalado.
- **Copa**: dorada sobre su casilla, con un brillo; su casilla se ve también desde lejos.
- **Números del bingo**: pequeños sobre cada casilla. Al acabar el movimiento, el número sale en grande un momento.
- Una tirada normal dura de 5 a 8 s animada.
- **batalla**: antes de la `prueba` del juego, el cartel de quién contra quién; durante la prueba y el juego, los equipos a los lados y los votos.

## Móvil

- **Sala (máster)**: primero «Tablero» o «Party». Con Tablero, copas 1, 2 o 3 en lugar del número de juegos.
- **tirada, me toca**: dados y «¡Tira!» enorme en la zona del pulgar. **No me toca**: «Tira Ana».
- Siempre en `tirada` y `mueve`: mis monedas y copas, a cuántas casillas está la copa, y el cartón con el botón «¡Bingo!».
- **batalla sin mí**: «¿Quién gana?» con los dos equipos en dos botones grandes.
