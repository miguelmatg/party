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

- **Reto**: `{ n, semilla, negras }`. `n` de 11 a 24; la primera vez, de 9 a 13. Desde la segunda vez, `negras` puede ser mayor que 0: esas son las que hay que contar (de 5 a 10) entre las blancas, y la frase lo dice antes de empezar.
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
