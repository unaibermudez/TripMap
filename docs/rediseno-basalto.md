# Rediseño «Basalto»: bitácora

«Basalto» es el rediseño de la interfaz de TripMap: un tema oscuro sobre el
color de la roca volcánica de Islandia, con placas sobre el mapa, títulos en
serif y datos en monoespaciada. El diseño aprobado está en el
[lienzo de Basalto](https://claude.ai/artifact/PvzT1QCRRHEUr8FEtXCZCw) y se
implementa tal como está.

Decisiones del autor:

- Rama `feat/rediseno-basalto` desde `main`, con un commit por paso validado.
- La galería a pantalla completa incluye un minimapa.
- La hoja móvil se abre tocando y arrastrando.
- La fuente de los títulos es Newsreader.

## Pasos

1. Fundamentos: fuentes, tokens de color, título del viaje, colores de capítulo y formateadores.
2. Store y teclado.
3. Capas del mapa.
4. Raíl de la timeline.
5. Armazón y layout.
6. Tarjeta, contenido de la hoja y chip de vista general.
7. Galería a pantalla completa.
8. Minimapa de la galería.
9. Documentación y pasada final.

## Bitácora

### Paso 1

- **Fuentes** con el Fonts API de Astro (`fonts` en `astro.config.mjs` y
  `<Font>` en `src/pages/index.astro`). Ha funcionado el proveedor de Google:
  el build descarga los woff2 y los sirve desde `/TripMap/_astro/fonts/`, sin
  peticiones a Google desde el navegador. Newsreader y Schibsted Grotesk son
  variables, así que salen 4 ficheros: uno por familia y dos para IBM Plex Mono
  (400 y 500). Newsreader usa el `opsz` por defecto. Se precargan Schibsted 400
  y Newsreader.
- **Tokens** en `src/styles/global.css` (`@theme`): `font-sans`, `font-serif`,
  `font-mono` y los colores `basalt`, `plate`, `hairline`, `title`, `ui`,
  `body`, `secondary`, `secondary-strong` y `muted`. Foco visible global. El
  `body` usa la sans; el resto de la interfaz sigue con el aspecto antiguo
  hasta el paso 5.
- **Título del viaje:** `title` en `tripSchema`, `src/data/trip.ts` con
  «Islandia» y `<title>` «Islandia · TripMap».
- **Colores de capítulo:** `#E2B35C` (Círculo Dorado) y `#8EC9D6` (Costa Sur).
- **Funciones puras** con tests: `formatShortRange` y `tripDateRange`
  (`src/lib/dates.ts`), `formatCoords`, `formatIndex` y `formatPhotoCounter`
  (`src/lib/format.ts`), `contrastRatio` y `darkenForContrast`
  (`src/lib/color.ts`, devuelve hex en mayúsculas).
- **Utilidad `plate`** (`@utility` de Tailwind): fondo basalto al 90 %, línea de
  1 px y radio de 3 px. Es la superficie de los controles sobre el mapa.
- **Validación:** typecheck, 180 tests y build en verde; e2e con la interfaz
  antigua, 7 en verde y 1 omitido (el de la hoja móvil en escritorio). Nota: el
  Playwright 1.62.1 del repo pide el navegador `chromium_headless_shell-1234`
  y en esta máquina solo está el 1243; los validadores usan una config
  temporal fuera del repo que apunta al 1243. Para el comando normal hace falta
  `npx playwright install`.

### Paso 2

- **Store** (`src/lib/store.ts`): campos nuevos `isOverview`, `photoIndex` e
  `isGalleryOpen`, y acciones `showOverview`, `exitOverview`, `setPhoto`,
  `nextPhoto`, `prevPhoto`, `openGallery` y `closeGallery`.
  - `showOverview` también recoge la hoja móvil (`isPanelOpen` a `false`).
  - Las fotos se recortan a las de la parada activa, sin dar la vuelta; en una
    parada sin fotos `setPhoto` y `openGallery` no hacen nada. `openGallery(i)`
    con un `i` no numérico abre en la foto visible.
  - `goToStop`, al cambiar de verdad de parada, pone `photoIndex` a 0, cierra la
    galería y sale de la vista general en un único `set`. Elegir la parada que
    ya está activa solo sale de la vista general (si se estaba en ella). Como
    hasta ahora, repetir el estado actual no avisa a nadie, en ninguna acción.
- **Teclado** (`src/lib/keyboard.ts`, nuevo): `keyAction(event, state)` devuelve
  el nombre de la acción del store o `null`. Con la galería abierta las flechas
  cambian de foto y Esc la cierra; si no, las flechas cambian de parada y Esc no
  hace nada. Con Alt, Ctrl o Meta no hace nada.
- **Un único listener de `keydown`** en `App.tsx`, que pasa el estado del store a
  `keyAction` y llama a la acción devuelta (con `preventDefault`). Se quita el
  de `Timeline.tsx`. Con la interfaz actual el comportamiento es el mismo.
- **`urlSync.ts`** no cambia: ya solo reacciona a `currentStopIndex` e
  `isScrubbing`. Se añaden tests de que la vista general, las fotos y la galería
  no tocan el historial, ni siquiera durante un arrastre.
- **Tests:** `store.test.ts` (cada acción, casos sin aviso y reinicios al
  cambiar de parada; el fixture gana fotos en dos paradas), `keyboard.test.ts`
  y `urlSync.test.ts`. Typecheck y 217 tests en verde.
- **Validación:** typecheck, 217 tests y build en verde; e2e 7 en verde y 1
  omitido. Un spec aparte, fuera del repo, comprobó que las flechas siguen
  moviendo de parada y que Esc sin galería no hace nada. Queda anotado para el
  paso 7: el listener global no mira `defaultPrevented`, así que la galería no
  debe tratar las flechas por su cuenta.

### Paso 3

- **Paleta por basemap** en `src/lib/basemap.ts`: sustituye a `routeColor` y
  `travelledColor`. En satélite, casing oscuro, ruta pendiente blanquecina
  punteada y recorrida en el color del capítulo. En Positron, casing blanco,
  pendiente `#5B6B71` y el color del capítulo oscurecido con
  `darkenForContrast` hasta 3:1 sobre blanco (`#E2B35C→#C28A23`,
  `#8EC9D6→#42A0B5`). Esto revierte los colores violeta/ámbar de §3.8.
- **Glyphs en el satélite**: `GLYPHS_URL` apunta al servidor de Carto sin
  versión y `LABEL_FONT_STACK` es `Montserrat SemiBold, Open Sans Bold, Noto
  Sans Regular`; comprobado con curl (200). La etiqueta del mapa usa Montserrat
  y no Schibsted Grotesk: es una limitación de los glyphs, aceptada.
- **Datos**: `legsCollection` da una línea por tramo con `{index, color}`, en el
  color del capítulo de la parada de llegada. Se retiran `routeLine`,
  `partialRouteLine` y `lineCollection`; el invariante del prefijo de N tramos
  pasa a los tests de `legsCollection`.
- **Capas** (`src/lib/mapLayers.ts`, nuevo): `tripLayers(palette,
  chapterColors, i)` y `filtersFor(i)`. Orden: casing, recorrida, pendiente,
  halo, visitadas, pendientes, actual y etiqueta. La pendiente va encima de la
  recorrida para que se vea cuando la ruta vuelve sobre sus pasos (Gullfoss →
  Úthlíð). Puntos con `line-dasharray [0, 3]`; etiqueta a la derecha del
  marcador, en una línea (`text-max-width` 100). En Positron el color se
  traduce con un `match` sobre los colores de capítulo, así que los datos no
  dependen del basemap; por eso `tripLayers` recibe un argumento más que en el
  plan.
- **MapView**: al cambiar de parada solo hace `setFilter`. Al cambiar de
  basemap reaplica los filtros sin volver a volar, así que respeta el
  desplazamiento del usuario.
- **Validación**: typecheck, 236 tests, build y e2e (7 en verde y 1 omitido)
  sin errores de consola; glyphs con 200 y etiqueta renderizada en los dos
  basemaps. La validación visual pidió cuatro ajustes (etiqueta partida, rayas
  en vez de puntos, tramo de vuelta tapado y vuelo al cambiar de basemap), ya
  corregidos en una ronda. Queda sin hacer, a propósito, darle la vuelta a la
  etiqueta cuando la parada cae cerca de la tarjeta: con el padding de cámara
  del paso 5 no debería hacer falta.

### Paso 4

- **Raíl** con el estilo Basalto: placa oscura de 84 px en escritorio y 44 px
  en móvil. En escritorio, el capítulo abierto muestra título y fechas
  (`formatShortRange`); la pista lleva los días, la línea con el tramo
  recorrido, una marca por parada y el nombre de la parada actual; a los lados,
  los capítulos plegados son botones con un punto por parada. En móvil, título,
  puntos y un botón «<capítulo> ›» al siguiente (y «‹» al anterior, que el
  diseño no tenía).
- **Accesibilidad**: las marcas dejan de ser botones. El único control
  enfocable de la pista es el `slider` ARIA (`aria-valuetext` con el nombre de
  la parada) y el arrastre y el click salen de él, para que 100 paradas no
  llenen el tabulador. Se mantienen el hueco mínimo de 28 px, el scroll y
  `scrollLeftFor`.
- **Funciones puras** en `src/lib/timeline.ts`: `dayMarks`, `labelAlign` y
  `labelRoom` (el hueco que le queda al nombre, que se recorta con puntos
  suspensivos en vez de desbordar la pista). No se añadió `travelledRatio`:
  `stopCenterRatio` ya da ese valor.
- **e2e**: el chequeo de desborde apunta a `[data-testid="timeline-scroller"]`;
  la timeline se comprueba por `aria-valuenow`/`aria-valuetext`, el nombre
  visible en escritorio y la ausencia de botones dentro del slider; cada test
  falla si hay errores de consola.
- **Validación**: verde junto con el paso 3. La validación visual pidió bajar
  1 px la línea, recuperar el −3 px de las etiquetas de día y que el nombre no
  desborde; corregido en una ronda.
