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

### Paso 5

- **Armazón**: el mapa va a sangre sobre `bg-basalt` y todo lo demás flota
  encima como placas (`App.tsx`). El `body` pasa a `bg-basalt text-ui`. En
  escritorio, título arriba a la izquierda, tarjeta de 448 px de arriba abajo
  con margen 24 y raíl de 84 px abajo, de margen a margen hasta la tarjeta. La
  barra de encuadre y tipo de mapa va a la izquierda de la tarjeta
  (`right: 496`) desde 1140 px (`WIDE_MIN_WIDTH`, breakpoint `wide` de
  Tailwind); por debajo, y hasta móvil, baja 12 px bajo el título y los dos
  botones de encuadre se quedan en icono (el texto pasa a `sr-only`), porque
  título, barra y tarjeta no caben en una fila. El contenido de la tarjeta es
  el de antes con los colores pasados a los tokens oscuros (`StopPanel`,
  `Markdown`, `PhotoGallery`): su diseño es el paso 6.
- **Medidas** en `src/lib/layout.ts` (nuevo, con tests): margen 24, tarjeta
  448, raíl 84, barra 44, placa del título 106 (medida en el navegador, con
  `leading-[1.3]` en rótulo y fechas), ficha 340; en móvil margen 12, raíl 44,
  iconos 44, hoja recogida 248 (asa 18 + raíl 44 + cabecera + navegación 56) y
  hoja a media altura `max(248, min(560, alto − 200))`.
  `layoutCssVars(isPanelOpen, dragHeight)` las pone como variables CSS en la
  raíz de la isla (`--card-gutter`, `--toolbar-stack-top`, `--attrib-bottom`,
  `--sheet-h`…), así que el CSS y la cámara leen los mismos números.
- **Cámara**: `cameraPadding(size, {isOverview, isPanelOpen})` da el hueco libre
  de placas. Escritorio: arriba el título (`desktopTopInset`: más la barra si
  va debajo), derecha tarjeta + 2 márgenes, abajo raíl + 2 márgenes. Móvil:
  arriba el título, 12 a cada lado (simétrico: la columna de iconos está
  arriba, lejos de la parada) y abajo la hoja, recogida o a media altura.
  `MapView` mide su contenedor (`resize` de MapLibre) y un único efecto lleva la
  cámara: salta en el primer encuadre y mientras se arrastra, vuela al cambiar
  de parada, encuadra todo el viaje al entrar en la vista general y vuelve a la
  parada al salir. Si solo cambia lo que tapan las placas (la hoja, el tamaño),
  reencuadra sin animación, salvo que haya un vuelo en marcha: entonces lo
  retoma hacia el mismo destino con el padding nuevo, en vez de cortarlo con
  `jumpTo`. `fitTrip` encuadra el viaje: `fitBounds` suma su padding al de la
  cámara, así que se le pasa la diferencia (`paddingDelta`), y nunca se acerca
  más que un punto de zoom por debajo de la parada (`overviewMaxZoom`). El zoom
  de parada (7,35 en escritorio y 6,2 en móvil) sale de medir las distancias
  entre paradas de las referencias; el arranque ya no se queda en el zoom 4,5.
  Entre paradas se respeta el zoom del usuario.
- **Vista general provisional**: hasta el paso 6 la tarjeta sigue a la vista
  en la vista general, así que la cámara le deja su hueco
  (`OVERVIEW_SIDE_WIDTH = CARD_WIDTH`). El paso 6 la cambiará a `CHIP_WIDTH` y
  recolocará la barra y el raíl como en el diseño.
- **Hoja de móvil** (`BottomSheet.tsx`, nuevo): asa, raíl y parada. El asa es
  un `button` con `aria-expanded`, `aria-controls="stop-panel-content"` y
  «Desplegar el relato» / «Recoger el relato»; se ve de 18 px pero se toca en
  24 (un `::before` que sube hasta el hueco bajo la atribución). Un toque o el
  teclado alternan con `togglePanel`. El arrastre (solo puntero principal) deja
  la altura en `App` mientras dura, como `--sheet-h`, para que la atribución
  siga a la hoja; en cuanto pasa de la altura recogida se enseña el cuerpo
  (`data-expanding`), y al soltar encaja en la altura más cercana
  (`snapSheetOpen`), sin transición. El `click` que sigue a un arrastre con
  ratón se descarta; con el dedo no llega, así que el descarte se olvida en el
  siguiente `pointerdown`, y el de teclado (`detail` 0) nunca se descarta. La
  hoja va por encima de los controles de MapLibre (`z-[3]`). No hizo falta
  acción nueva en el store. En escritorio la hoja es `md:contents` y el asa no
  se ve. Se quita el botón «Ver más».
- **Controles**: `MapControls` pinta la barra de escritorio («Parada actual» y
  «Todo el viaje» con `aria-pressed`, y el conmutador SATÉLITE/MAPA en mono) y
  la columna de tres iconos de 44 px de móvil; el CSS enseña una u otra.
  «Todo el viaje» llama a `showOverview` y «Parada actual» a `exitOverview`; si
  ya se está en ese estado, vuelven a encuadrar por si el usuario ha movido el
  mapa. El botón de basemap de móvil se llama «Cambiar a mapa» / «Cambiar a
  satélite» (`otherBasemap`). El selector ofrece primero el satélite, como en
  el diseño.
- **Satélite oscurecido**: el diseño pone un velo de basalto al 22 % sobre la
  foto; se aproxima con `raster-brightness-max` 0,78 en la capa de imagen
  (`SATELLITE_BRIGHTNESS_MAX`), no en la de etiquetas de referencia.
- **Título** (`TripTitle.tsx`, nuevo): Newsreader 500 de 36 px con rótulo y
  fechas con año en escritorio; 22 px con fechas cortas en una línea en móvil
  (`tripDateRange` acepta el formateador).
- **Atribución**: `AttributionControl` en `bottom-left`, sin compactar, sobre
  el raíl (`bottom: 116`, sin pasar de la tarjeta) o sobre la hoja
  (`--sheet-h + 6`, también durante el arrastre), con fondo de placa y texto de
  11/10 px.
- **e2e**: la atribución no choca con ninguna placa al arrancar, con la hoja a
  media altura, en la vista general y en Positron; título, barra, tarjeta, raíl
  y atribución no se pisan a 1024×768, 800×800 y 1440×900, también en la vista
  general, y el título mide 106 px; un único botón «Siguiente»; vista general
  con `aria-pressed` y salida con Siguiente y con «Parada actual»; arrastre del
  asa con ratón y con el dedo (CDP), seguido de un toque y de Intro que siguen
  alternando; las tres familias en `document.fonts`; `pageerror` en el
  fixture; capturas `ref-*` a 1440×900 y 390×844 y `07-estrecho-*`.
- **Validación**: la primera ronda pidió diez ajustes (barra que pisaba el
  título por debajo de 1140 px, clicks perdidos tras un arrastre táctil, vista
  general que acercaba y dejaba paradas bajo la tarjeta, vuelo cortado al
  mover la hoja, asa pequeña para el dedo, atribución sobre la hoja al
  arrastrar, encuadre de móvil, alto del título, velo del satélite y alias
  sobrantes), corregidos en una ronda.
