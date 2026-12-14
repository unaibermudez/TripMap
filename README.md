# TripMap

Sitio estático para visualizar viajes: un mapa interactivo con la ruta y las
paradas, y una línea de tiempo sincronizada con él. Sirve para cualquier viaje
que se pueda contar como una secuencia de paradas, desde una vuelta a un país
hasta un recorrido de varios años. Todo el contenido vive en el repositorio y
se resuelve en tiempo de build; no hay backend, ni base de datos, ni usuarios.

🌍 **https://unaibermudez.github.io/TripMap/** · versión **1.0.0**

![El mapa de satélite del suroeste de Islandia con la ruta en el color del capítulo, el título del viaje arriba a la izquierda, la tarjeta de Þingvellir con su foto a la derecha y el raíl de la línea de tiempo abajo](docs/captura.png)

## Qué hace

La interfaz es «Basalto»: un tema oscuro con el mapa a pantalla completa y el
resto flotando encima como placas, títulos en serif y datos en monoespaciada.

- **Mapa** con la ruta ya recorrida en el color de cada capítulo, la que falta
  punteada y una parada por punto, con la actual resaltada y rotulada. Se puede
  ver sobre foto de satélite (el de partida) o sobre un mapa sobrio en grises.
  Una barra encuadra la parada actual o el viaje entero.
- **Tarjeta de la parada** con la foto, las miniaturas, las fechas, las
  coordenadas, el texto y los botones de anterior y siguiente. En la vista del
  viaje entero se cambia por una ficha pequeña y una leyenda de capítulos.
- **Raíl de la línea de tiempo** con el capítulo activo abierto y el resto
  plegados a los lados. Se navega con click, con arrastre o con las flechas del
  teclado.
- **En móvil**, el raíl y la parada van en una hoja inferior que se despliega
  tocando o arrastrando su asa.
- **Galería a pantalla completa** con las fotos de la parada y, en escritorio,
  un minimapa que la sitúa.
- **La URL refleja la parada** como `?stop=<id>`, así que cualquier momento del
  viaje se puede enlazar y el botón de atrás funciona.

## Puesta en marcha

```bash
npm install
npm run dev
```

El sitio se sirve en **http://localhost:4321/TripMap/**. La barra final importa:
el sitio cuelga de `/TripMap/` también en local, para que el desarrollo vea las
mismas URLs que GitHub Pages.

| Comando | Qué hace |
| --- | --- |
| `npm run dev` | Servidor de desarrollo |
| `npm run build` | Build de producción en `dist/` |
| `npm run preview` | Sirve el build |
| `npm run test` | Vitest, una pasada |
| `npm run test:watch` | Vitest en watch |
| `npm run test:e2e` | Playwright: layout en escritorio y móvil, con capturas en `e2e/screenshots` |
| `npm run typecheck` | `astro check` + `tsc --noEmit` |
| `npm run lint` | Biome, solo el linter |
| `npm run roads` | Genera la ruta real por carretera de los tramos en coche o bus que aún no la tengan |
| `npm run photos` | Redimensiona las fotos de `photos-src/` y las deja en webp en `public/photos/` |

## Añadir contenido

Los datos están en `src/data`, en TypeScript plano:

- `stops.ts` — las paradas, **en orden de viaje**. Su posición en el array es el
  orden canónico; las fechas son etiquetas, no ordenan nada.
- `legs.ts` — un tramo por cada par de paradas consecutivas. La ruta se genera
  de las coordenadas y se suaviza con un spline: el array `via` está solo para
  corregir los tramos donde la curva se va por donde no se pasó.
- `chapters.ts` — los capítulos, con su color.
- `trip.ts` — el título del viaje, que encabeza la página.

Las fotos van en `public/photos`, en una carpeta por viaje, y se referencian
desde la parada con su ruta absoluta (`/photos/islandia/kerid-1.jpg`), su pie y
sus dimensiones, que son obligatorias para reservar el hueco antes de que
carguen. `npm run photos` las prepara: coge los originales de
`photos-src/<viaje>/` (no se versiona), los deja a 1600 px en webp en
`public/photos/<viaje>/` e imprime el `src`, el `width` y el `height` de cada
una, listos para pegar. Con `focus`
(`"50% 62%"`) se elige qué parte de la foto se ve cuando la tarjeta la recorta.

Al arrancar, el loader valida los datos con Zod y falla con un error que nombra
lo que está mal: ids repetidos, un capítulo sin paradas, paradas de un mismo
capítulo no contiguas o una cadena de tramos que no cuadra con el orden de las
paradas.

## Cómo está hecho

Astro con una única isla de React, TypeScript estricto, MapLibre GL JS, Turf,
Zustand, Zod, Tailwind, Vitest y Playwright. Las fuentes (Newsreader, Schibsted
Grotesk e IBM Plex Mono) las descarga Astro en el build y las sirve el propio
sitio.

Hay **un solo estado central** (Zustand). El mapa, la línea de tiempo y el panel
leen de él y escriben en él, y nunca se hablan entre ellos: todas las formas de
navegar acaban cambiando el mismo índice de parada. La lógica pura vive en
`src/lib` y se prueba sin DOM.

El razonamiento detrás de cada decisión —por qué el spline se calcula por tramo,
por qué la escala de la línea de tiempo es uniforme, cómo se encuadra la cámara
para que la parada no caiga bajo una placa— está en
**[docs/SPEC.md](docs/SPEC.md)**. El registro paso a paso del rediseño está en
[docs/rediseno-basalto.md](docs/rediseno-basalto.md).

## Despliegue

Cada push a `main` dispara el workflow de GitHub Actions, que pasa `typecheck`,
el linter y los tests antes de construir y publicar en GitHub Pages. Los tests de
Playwright corren en otro workflow, en cada PR y en cada push a `main`, sin
bloquear la publicación: descargan el basemap de un CDN y un fallo de red no
debe dejar el sitio sin desplegar.

## Atribución

El basemap sobrio es [CARTO Positron](https://carto.com/basemaps/), con datos de
[OpenStreetMap](https://www.openstreetmap.org/copyright). Las imágenes de
satélite son de Esri, Maxar y Earthstar Geographics. La atribución se muestra en
el mapa y no se puede quitar: es la condición de uso de los tres.
