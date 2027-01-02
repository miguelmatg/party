# La voz que lee las instrucciones

Para quien aún no lee: la pantalla dice en alto cómo se juega, antes de cada juego.

- **Cuándo**: al empezar la `prueba`, medio segundo después de que aparezca el juego. Una vez. Se corta al salir de la prueba. Mientras habla, la música baja aún más; los efectos siguen.
- **Repetir**: en la prueba, el móvil de quien tiene ayudas lleva un botón de altavoz, «Escuchar». Manda `{ t: 'repetir' }` y la pantalla lo dice otra vez, si no lo está diciendo ya.
- **Ajuste**: en «Sonido» del menú de quien manda, «Voz»: «No», «Con ayudas» (de fábrica: habla solo si juega alguien conectado con ayudas) y «Siempre». Lo guarda la pantalla con los otros dos (`voz: 0 | 1 | 2`); unos ajustes guardados sin `voz` valen 1. El botón de la tele que apaga todo también la calla.
- **Archivos**: `public/son/voz/<clave>.mp3`, uno por frase, mono y menos de 45 KB. Se pide solo el que toca, al empezar la prueba y solo si va a hablar. Si no llega en 4 s o falla, silencio. Con el audio dormido no se guarda para después.
- **Clave**: el id del juego, o lo que diga `voz?(reto): string` del juego: `en-punto-10`, `rebano-negras`. Una prueba comprueba que cada juego y cada variante tiene texto y archivo, y que no sobra ninguno.
- **Textos**: `arte/sonido/voz.json` (`clave: texto`). Para oír, no para leer: cortos, con el nombre del juego primero y los números en letras.
- **De dónde sale**: Piper, libre y sin conexión, con la voz `es_ES-sharvard-medium` (hablante 1; CC BY 3.0, apuntada en `arte/sonido/CREDITOS.md`). `npm run voz` las vuelve a grabar; cómo instalarlo está al principio de `arte/sonido/voz.py`.
