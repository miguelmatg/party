# Party

Juego de tablero con minijuegos para jugar en familia: el tablero se ve en la tele, la tablet o el portátil, y cada persona usa su móvil de mando. Es un proyecto aparte de Scoreboards.

## Estado

Se puede jugar una partida entera con un minijuego, **En punto** (parar el reloj justo en los segundos pedidos): sala con QR, personajes, prueba sin puntos, juego, resultado y podio. Todavía no hay tablero dentro de la partida. Cómo está pensado: [docs/modo-party.md](docs/modo-party.md).

## Entradas

| Dirección | Qué abre |
| --- | --- |
| `/` | Pregunta si este aparato es la pantalla o un móvil |
| `/?pantalla` | La pantalla grande: crea la sala y, si se recarga, sigue la partida |
| `/?sala=CODIGO` | El móvil (es lo que lleva el QR) |
| `/?prueba` | La prueba de fluidez del tablero |

## Prueba de fluidez

Unas fichas recorren el mapa tres veces, con la imagen en calidad alta (3840), media (2880) y ligera (1920). Al final sale una tabla, que conviene fotografiar en cada aparato:

- **Resultado**: «Va fluido» (50 imágenes por segundo o más y como mucho un 8 % de tirones), «Va justo» (28 o más) o «Va lento».
- **Por segundo**: imágenes por segundo de media.
- **Tirones**: parte de las imágenes que llegan tarde (más de 25 ms).
- **Peor**: la espera más larga entre dos imágenes.

Debajo aparecen el aparato, el navegador, la pantalla y la versión.

## Arrancarlo en local

Hace falta Node 22.

```sh
npm ci
npm run dev                  # para probar desde otro aparato: npm run dev -- --host
npm test
npm run build && npm run preview
```

`node scripts/partida-entera.cjs` juega una partida entera con una pantalla y tres móviles (recargas y cambio de máster incluidos) y deja las capturas en `/tmp/party-capturas/`. Con `--parte 1`, `2` o `3` hace un tercio de los juegos (menos de 100 s), y las tres pueden ir a la vez. Necesita Playwright, como `npm run arte`, y levanta él la web y un servidor de PeerJS.

`npm run arte` vuelve a dibujar el mapa y los personajes. Necesita Playwright instalado aparte (`npm install -g playwright && playwright install chromium`) y conexión para la letra. Al terminar imprime las casillas que van en `src/tablero/pueblo.ts`.

`npm run icono` saca de `arte/icono.svg` los iconos de `public/` (la pestaña y la pantalla de inicio).

## Carpetas

| Carpeta | Qué hay |
| --- | --- |
| `src/inicio/` | La entrada |
| `src/pantalla/` | La pantalla grande |
| `src/movil/` | El móvil |
| `src/partida/` | Las reglas y lo que viaja |
| `src/red/` | La sala por WebRTC, traída de Scoreboards |
| `src/juegos/` | Los minijuegos y el catálogo |
| `src/personaje/` | Los personajes y el creador |
| `src/tablero/` | El tablero: casillas, cámara y movimiento |
| `src/prueba/` | La prueba de fluidez |
| `arte/` | El dibujo en 3D (three.js) del que salen las imágenes |
| `public/img/` | Las imágenes ya dibujadas |
| `tests/` | Pruebas |
| `scripts/` | La partida entera automática |
| `.github/workflows/` | Pruebas y publicación |

## Navegadores

Como mínimo Chrome 63 o Safari 14. En uno más antiguo sale un aviso.

## Rendimiento

- Cargar solo lo que toca en cada momento.
- Animar solo `transform` y `opacity`, y los desplazamientos en píxeles, no en %.
- Nada en marcha sin motivo.
- Medir en los aparatos de verdad.

## Versiones y publicación

Los commits siguen [Conventional Commits](https://www.conventionalcommits.org/es/), en español: `feat:`, `fix:`, `perf:`.

En cada push a `main` todo es automático: pasan las pruebas, release-please calcula la versión y escribe el `CHANGELOG.md`, su PR se fusiona solo y la web se publica en GitHub Pages.

La primera vez hay que hacer esto en GitHub:

1. Poner el repositorio público.
2. En Settings → Actions → General, dar a los workflows permisos de lectura y escritura y marcar «Allow GitHub Actions to create and approve pull requests».
3. En Settings → Pages → Source, elegir «GitHub Actions».
4. En Actions, lanzar «publicar» con «Run workflow».
