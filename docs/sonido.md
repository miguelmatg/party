# Música y sonidos

Suena la pantalla grande. Los móviles callan, menos los tambores de Eco y un aviso corto cuando te toca tirar (despierta con el primer toque y respeta el botón de silencio de Eco).

## Cómo funciona

- `src/sonido/sonido.ts`: un solo `AudioContext` (con prefijo `webkit`), dos volúmenes (música y efectos) y un limitador suave al final. Sin Web Audio, todo sigue igual en silencio y nada lanza errores.
- Los navegadores no dejan sonar hasta que alguien toca la página. Se despierta con «Esta es la pantalla» o con cualquier toque o tecla. Si la pantalla se ha recargado y sigue dormida, sale un aviso pequeño, «Toca para el sonido», que se va solo al primer toque.
- Los efectos van en un solo archivo con sus tiempos; la música, en uno por pieza. Se descargan después de que la pantalla esté lista y nunca la retrasan. Si falta uno, no suena y ya está.
- Con la pestaña oculta, todo se calla.

```ts
type Efecto = 'entra' | 'listo' | 'cuenta' | 'ya' | 'dados' | 'paso' | 'gana' | 'pierde' | 'salida' | 'copa' | 'mudanza'
  | 'ruleta' | 'sorpresa' | 'cambio' | 'batalla' | 'turno' | 'numero' | 'bingo' | 'hecho' | 'explota' | 'mecha'
  | 'oveja' | 'resultado' | 'victoria' | 'toque';
type Pieza = 'sala' | 'tablero' | 'juego' | 'final';
export function sonar(e: Efecto, opciones?: { tono?: number; volumen?: number }): void;  // tono: 1 es el normal
export function musica(p: Pieza | null): void;        // pasa de una a otra con un fundido de 0,6 s; la misma no reinicia
export function flojo(si: boolean): void;             // música más baja
export function dormido(): boolean;                   // aún no le dejan sonar
export function volumen(v: { musica: 0 | 1 | 2; efectos: 0 | 1 | 2; voz: 0 | 1 | 2 }): void;  // apagada, baja, normal (voz: docs/voz.md)
export function tapar(si: boolean): void;             // música aún más baja mientras habla la voz
export function despertar(): void;                     // dentro de un toque
export function alDespertar(oye: (despierto: boolean) => void): () => void;
```

## Qué suena

- **Música**: `sala` en la sala; `tablero` en tirada y mueve; `juego` en la prueba, el juego y el resultado, más floja fuera del juego; `final` en el podio. Callada en la cuenta atrás, en el juego de En punto (ayudaría a contar), en el de Eco, en La soga y en Vaqueros.
- **Efectos**: los pasos suben de tono casilla a casilla. Las monedas suenan una por una, hasta cinco.
- Nada repite el mismo efecto más de una vez cada 60 ms. Qué suena en cada momento está en `src/sonido/guion.ts`. Los tambores del escenario de Eco no suenan, y en En punto tampoco el «hecho». Con el audio dormido, el primer gesto solo lo despierta. El móvil suspende el suyo tras cada sonido. Solo hay dos músicas decodificadas a la vez, y con la música apagada no se descarga.

## Volumen

En el menú del móvil de quien manda, «Sonido»: Música y Efectos, cada uno en apagado, bajo o normal. Lo guarda la pantalla (fuera de la partida) y se recuerda; al móvil le llega en `vista.sonido`, y manda `{ t: 'sonido', musica, efectos }`. También en la pantalla, junto al aspa, un botón que apaga y enciende todo (tecla M).

## De dónde salen

`arte/sonido/` los fabrica (`npm run sonido`). Los efectos parten de las colecciones CC0 de Kenney o están sintetizados; la música está escrita aquí, nota a nota. Cada archivo ajeno se apunta en `arte/sonido/CREDITOS.md` con su licencia. Menos de 150 KB de efectos y menos de 250 KB por pieza, en MP3 mono; `tablero`, que suena un cuarto de hora, hasta 450 KB.

`tablero` dura unos 94 s: A B A' C, un respiro con solo bajo y glockenspiel, B' A C' A'', cambiando quién lleva la melodía.

Los efectos van a 48 kHz: si un decodificador no quita el relleno del MP3, suenan 23 ms tarde, y las duraciones de `lista.ts` ya lo cuentan. La música no lo nota: sus bucles caen en señal que se repite.
