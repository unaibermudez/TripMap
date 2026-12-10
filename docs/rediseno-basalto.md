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

### Paso 6

- **Tarjeta** (`StopPanel.tsx`): pasa a ser solo el marco, el `aside`
  «Detalle de la parada». En escritorio es la tarjeta flotante de 448 px del
  diseño: foto de 264 px, pie, miniaturas, cuerpo con desplazamiento propio
  (18/28/24 de relleno) y navegación de 76 px. Piezas nuevas, cada una con su
  responsabilidad:
  - `StopHero`: la foto visible (`selectCurrentPhoto`) con `withBase`,
    `object-cover` y su encuadre (`focus`), contador `formatPhotoCounter`
    (solo con más de una foto, como en el diseño), botón «Ver las fotos a
    pantalla completa» que llama a `openGallery(photoIndex)` y pie. Es un
    `figure`: con pie, la foto lleva `alt=""` y la describe el `figcaption`
    (si no, el lector la leería dos veces); sin pie, «Foto de <parada>». Una
    parada sin fotos no lleva nada de esto.
  - `PhotoStrip`: en escritorio, miniaturas de 52×44 con «Ver foto n: <pie>»
    («Ver foto n» sin pie), `aria-current` en la activa y `setPhoto`. Van con
    `key` por posición, para que la que tiene el foco lo conserve al cambiar de
    parada. La opacidad de las inactivas va en la foto y no en el botón, que
    apagaría también el anillo de foco. El foco no puede ser el anillo de la
    activa (el del diseño, 2 px a 2 px): lleva además otro por dentro, sobre la
    foto. Un anillo más separado no cabe: la tira tiene 4 px de aire debajo.
  - `StopMeta`: línea en mono con el color del capítulo, `h2` en Newsreader
    (32 px en escritorio, 24 en móvil) y línea de datos con lugar, fecha,
    coordenadas y llegada (`TravelModeIcon` + «Llegada en coche»; en móvil,
    coordenadas y «En coche»). Con `compact` es solo la línea y el título. El
    `h2` del relato lleva `id="stop-title"` y `tabIndex={-1}`, sin anillo.
  - `StopNav`: «Anterior»/«Siguiente» con el nombre de la vecina; 76 px en
    escritorio (palabra y flecha en mono encima del nombre) y 56 px en móvil
    (flecha y nombre; la palabra queda `sr-only`). En los extremos, «Inicio del
    viaje»/«Fin del viaje» al 35 %, como en el diseño, con `aria-disabled` y un
    click que no hace nada (comprobado en el componente: `goToStop` a la misma
    parada saca de la vista general). Con `disabled`, el botón que llevaba al
    extremo perdía el foco. La opacidad va en el contenido, no en el botón, y
    el anillo de foco va por dentro (`-outline-offset-2`): el `overflow-hidden`
    de la tarjeta recortaba el de fuera. Encima, el fondo `#19242A` de los
    estados de Piezas.
  - `TravelModeIcon`: iconos de trazo de 16 px por modo, `aria-hidden`.
  - `Markdown`: reestilado a 15 px, interlineado 1,6 en móvil y 1,65 en
    escritorio, `#B9C6CA` y 12 px entre párrafos; enlaces en `text-ui`.
  - Se borra `PhotoGallery.tsx`. El botón de pantalla completa ya pone
    `isGalleryOpen`, pero el diálogo de la galería llega en el paso 7: hasta
    entonces no se ve nada al pulsarlo.
- **Desplazamiento del relato**: un único contenedor que se desplaza, el mismo
  en los dos tamaños, con la parada como `key`, así que cada parada se lee
  desde arriba sin ningún efecto. En móvil se desplazan la foto y el relato,
  como en Movil-relato; en escritorio, solo el relato. La foto y las
  miniaturas de escritorio van fuera, encima, para que no se rehagan al
  cambiar de parada y no pierdan el foco. Por eso `StopHero` se pinta dos
  veces (la de móvil dentro del contenedor, la de escritorio fuera), y nunca se
  ven las dos: lo que está en `display: none` no entra en el árbol de
  accesibilidad.
- **Hoja de móvil**: recogida enseña la cabecera («CRÁTER KERIÐ · 30 ABR» con
  «03 / 09» enfrente, y el título) y la navegación, como Movil-mapa; desplegada,
  `#stop-panel-content` lleva foto de 196 px a todo el ancho, pie, cabecera,
  datos y relato en un solo desplazamiento, como Movil-relato. La cabecera
  recogida y la del relato son dos `StopMeta`: el relato no puede salir de
  `#stop-panel-content` y la cabecera recogida tiene que verse con él oculto.
  Nunca se ven las dos (también durante el arrastre, con `data-expanding`), así
  que solo hay un `h2` en el árbol de accesibilidad. Sigue habiendo un único
  botón «Siguiente» en toda la página. Abrir la hoja, con el asa tocada o
  arrastrada, es `openStory`: en la vista general sale de ella, igual que la
  ficha. Recogerla sigue siendo `togglePanel`.
- **Vista general en escritorio** (Vista-general): la tarjeta entera,
  navegación incluida, se cambia por la ficha (`OverviewChip`): placa de 340 px
  a la derecha, a 84 px del borde (14 bajo la barra), con foto de 64 px,
  «CÍRCULO DORADO · 04 / 09», nombre en serif de 21 px, título y un `›`. Es un
  botón, «Abrir el relato de <parada>», que llama a `openStory`. Como la ficha
  desaparece al pulsarla, el mismo manejador lleva el foco al título del
  relato en el siguiente `requestAnimationFrame`. `ChaptersLegend` va abajo a
  la derecha, 20 px sobre el raíl y del mismo ancho: color, título, fechas
  cortas y número de paradas por capítulo. La barra pasa a `right: 24` y el
  raíl llega de margen a margen. Las placas suben a 0,92 y el raíl a 0,94.
- **Medidas** (`layout.ts`): `layoutCssVars` recibe el `LayoutState` entero.
  `--card-gutter` se sustituye por `--plates-right` (raíl y barra: 496, o 24 en
  la vista general) y `--attrib-right` (496, o 388 en la vista general, para
  no tocar la leyenda); nuevas `--chip-top` (84), `--legend-bottom` (128),
  `--plate-alpha` y `--rail-alpha`. La utilidad `plate` lee `--plate-alpha`.
  `TOOLBAR_HEIGHT` pasa de 44 a 46: en el diseño son 44 de botones más el borde
  de la placa, que aquí va por dentro de la caja. Con ella el margen de cámara
  de escritorio estrecho baja a 188. `--toolbar-stack-top` no cambia (142).
  `cameraPadding` en la vista general reserva `CHIP_WIDTH` + 2 márgenes (388) y
  se retira el alias provisional `OVERVIEW_SIDE_WIDTH`. Nueva utilidad
  `thin-scroll` para las barras de desplazamiento finas del diseño.
- **Store**: acción nueva `openStory`, que sale de la vista general y despliega
  la hoja en un único `set` (sin aviso si ya está así). En escritorio la hoja
  no se mira, así que equivale a salir de la vista general; en móvil «abrir el
  relato» es desplegar la hoja. No toca la parada ni la URL. Selector nuevo
  `selectCurrentPhoto` (la foto visible o `null`), que usan la foto y la ficha.
- **Datos**: campo opcional `focus` en las fotos (`object-position` en
  porcentajes, «50% 62%», de 0 a 100; validado por el esquema). Llevan el del
  diseño las fotos que lo tenían: keflavik-1, hveragerdi-2, thingvellir-4,
  gullfoss-1, uthlid-1, uthlid-2, seljalandsfoss-1 y skogafoss-2. El resto van
  centradas. Lo usan la foto, las miniaturas y la ficha; la galería del paso 7
  lo reutilizará.
- **Funciones puras** con tests: `src/lib/panelText.ts` (nuevo:
  `stopEyebrow`, `stopCounter`, `chipEyebrow`, `stepTargets`, `photoLabel`,
  `photoAlt` y `legendDetail`) y, en `travel.ts`, `arrivalLabel` y
  `travelModeHeading`.
- **Newsreader con tamaño óptico**: el diseño la carga con su eje `opsz`
  (6..72) y la nuestra venía sin él, con títulos un 2 % más anchos. En
  `astro.config.mjs` va `options.experimental.variableAxis.opsz` (lo acepta
  el proveedor de Google de unifont por familia). Comprobado en el build: a
  32 px el mismo texto mide 578 px con `opsz` 6, 494 con 72 y 457,7 con el
  automático, igual que con 32. «Caminando entre / dos continentes» corta ya
  como en Main.
- **Retoques del resto de la página**:
  - El anillo de foco global (`:focus-visible`) pasa a `@layer base`. Fuera de
    capa ganaba a todas las utilidades, y un componente no podía moverlo: ni
    las miniaturas ni la navegación, ni el `focus-visible:outline-offset-[-2px]`
    que ya tenía la pista de la timeline, que hasta ahora no hacía nada.
  - Sin transiciones (§8 del plan): fuera el `transition-[width]` del tramo
    recorrido en `StopTicks` (y con él su prop `animate`) y el
    `transition-colors` de `CollapsedChapter`.
  - `CollapsedChapter` en escritorio con interlineado `normal`, como el diseño:
    con el 1,5 heredado, los 6 px entre título, fechas y puntos se veían de más
    (ahora 818/839/855, como en Vista-general).
  - Los enlaces de la atribución van subrayados, como en Vista-general. En la
    del satélite el diseño no tiene enlace; el nuestro a Esri también se
    subraya.
- **Decisiones y desviaciones del diseño**:
  - La línea de arriba sigue el diseño y no el encargo («<CAPÍTULO> · PARADA n
    DE N»): en escritorio, capítulo a la izquierda y «Parada 04 / 09» a la
    derecha; en móvil, lugar y día a la izquierda y «03 / 09» a la derecha.
  - El pie de foto es solo el pie, como en el diseño; la fecha de la foto queda
    para la galería.
  - Piezas solo dibuja el coche: el resto de iconos de modo (autobús, tren,
    barco, avión y a pie) se han dibujado en la misma rejilla y trazo.
  - El diseño de móvil no tiene miniaturas: allí las fotos se pasan en la
    galería. Tampoco tiene vista general: la ficha va en el sitio de la
    cabecera de la hoja recogida, sin borde propio, con la navegación debajo
    («Siguiente» sigue sacando de la vista general), y la leyenda no se enseña.
    Al tocar la ficha se sale de la vista general con la hoja desplegada.
  - Por debajo de 1140 px la barra sigue bajo el título también en la vista
    general, y la ficha sube al margen superior (`wide:top-[var(--chip-top)]`).
- **e2e**: tarjeta en Þingvellir (figura con su pie y sin foto en el árbol,
  contador, pantalla completa, título, coordenadas, llegada, vecinas; en
  escritorio seis miniaturas, `aria-current` que pasa a la segunda con su foto
  y «2 / 6», sin cambiar URL ni historial; con el foco en la primera, la flecha
  lleva a Gullfoss con la primera foto activa y el foco en su miniatura; en
  móvil, sin miniaturas). Nuevos: el relato vuelve arriba al pasar a la
  siguiente parada, en los dos tamaños (sin la `key` falla: se queda en 159 y
  189 px); en la última parada «Siguiente» queda desactivado sin perder el
  foco, y pulsarlo no hace nada; en móvil, desplegar la hoja en la vista
  general (tocando y arrastrando el asa) sale de ella; Intro en la ficha deja
  el foco en el título; y Newsreader tiene el eje `opsz`. Vista general con
  ficha y leyenda (contenido, tarjeta oculta y sin «Siguiente» en escritorio;
  barra, raíl, ficha y leyenda en su sitio), salida con la ficha (en móvil,
  además, con la hoja desplegada), con la flecha o «Siguiente» y con «Parada
  actual»; la leyenda entra en los chequeos de solape y de la atribución.
  Capturas nuevas `08-tarjeta` y `ref-*` renovadas. En el test del arrastre
  con el dedo, el dedo ahora se para antes de soltar: soltando en marcha
  Chrome lanza una inercia y el toque que llega mientras dura solo la frena,
  sin `click`. Fallaba dos de cada tres veces y no era cosa de la hoja.
- **Validación**: typecheck y 295 tests en verde; e2e 23 en verde y 5 omitidos
  (los de una sola variante), sin errores de consola. Las capturas a 1440×900 y
  390×844 coinciden con Main, Vista-general, Movil-mapa y Movil-relato salvo el
  zoom de la vista general (paso 5). Los anillos de foco, comprobados a
  teclado: doble en la miniatura con foco, activa o no, frente al sencillo de
  la activa; por dentro y entero en «Siguiente» desactivado.

### Paso 7

- **Galería** (`Gallery.tsx`, nuevo): un `<dialog>` nativo, «Fotos de
  <parada>», montado en `App` (sigue habiendo una sola isla). Un único efecto
  hace de puente con el DOM, como en `MapView`: `showModal()` cuando
  `isGalleryOpen` pasa a `true` y `close()` cuando pasa a `false`. En modal el
  resto de la página queda inerte, el foco entra por «Volver al mapa» y, al
  cerrar, el navegador lo devuelve al botón de pantalla completa. El contenido
  solo existe con la galería abierta, así que las fotos no se descargan hasta
  entonces (y el minimapa del paso 8 se creará y se quitará con él).
- **Esc, un solo camino**: lo atiende el listener de teclado de `App`
  (`keyAction` → `closeGallery`), que cancela la tecla; con la tecla cancelada
  Chrome no pide cerrar el diálogo, así que no llega `cancel` y el diálogo se
  cierra una sola vez, desde el store (lo comprueba el e2e contando eventos:
  solo `close`). Para lo que sí llegue (el gesto de atrás de Android), `cancel`
  se cancela y despacha `closeGallery`, y `close` pone el store al día si el
  navegador no deja cancelarlo; `close` llega en una tarea aparte, así que no
  hace nada si el diálogo ya se ha vuelto a abrir. `closeGallery` sin cambio no
  avisa: nunca se notifica dos veces. La galería no trata las flechas: las
  pasa el mismo listener a `nextPhoto`/`prevPhoto`.
- **Escritorio, como Galeria**: velo `rgba(8,12,14,0.9)` como `::backdrop`;
  cabecera a 96/24 con el capítulo en mono, en su color y en una línea, nombre
  en un `h1` de Newsreader de 28 px y «Foto 3 de 6» (`aria-live="polite"`,
  para que se anuncie al pasar de foto); «Volver al mapa» con aviso `Esc`
  (`kbd` oculto al lector; el botón lleva `aria-keyshortcuts`); foto de margen
  a margen (96 px) y entera, `object-contain`, sin el encuadre `focus` porque
  no se recorta; «Foto anterior»/«Foto siguiente» de 48 px a media altura del
  hueco de la foto, fuera del `figure`, con `aria-disabled` y la flecha apagada
  en los extremos, sin dar la vuelta, como `StopNav`; pie con la fecha
  (`<time>`, `formatDateRange`) en una fila de 56 px como mínimo, que siempre
  está para que las miniaturas no salten; y miniaturas de 96×64
  (`GalleryThumbs.tsx`, nuevo) con «Foto n: <pie>», `aria-current`, `setPhoto`
  y su `focus`. La foto, el pie y su fecha son un `figure`, con `photoAlt` como
  en la tarjeta. Las medidas salen de una columna flexible (24 + 48 + 24
  arriba, 20 + 56 + 64 + 64 abajo), así que a 1440×900 la foto mide 1067×600 y
  todo cae en el píxel del diseño; con otro alto crece o encoge la foto. En
  escritorio estrecho (768–880 px) el pie puede ocupar tres líneas: la fila
  crece, la foto encoge y un relleno de 12 px lo separa del anillo de la
  miniatura activa.
- **Solo el mapa detrás del velo**: con la galería abierta la raíz de la isla
  lleva `data-gallery-open` (del store) y `global.css` oculta con
  `visibility: hidden` todo menos el canvas del mapa y el diálogo: título,
  barra, tarjeta, raíl, leyenda y atribución, como en el diseño. No se
  desmontan, así que el foco puede volver a la tarjeta al cerrar. La
  atribución del mapa grande se oculta porque, a la vista, quedaba debajo de
  las miniaturas: en escritorio la lleva el minimapa (paso 8), del mismo
  basemap, y en móvil el velo es opaco y el mapa no se ve.
- **Minimapa**: no hay elemento vacío; queda el hueco. El pie y la tira se paran
  a 288 px del borde derecho (240 del minimapa y dos márgenes), así que el paso
  8 solo tiene que poner `GalleryMinimap` abajo a la derecha, a 24 px.
- **Escritorio o móvil, por ancho y alto**: la disposición de escritorio va con
  la variante `gallery-wide` (`@custom-variant` en `global.css`: 768 px de
  ancho y 600 de alto), no con `md:`. Un móvil apaisado (844×390) tiene el
  ancho de `md:` pero no el alto: con la de escritorio la foto se quedaba en
  160×90; ahora usa la de móvil.
- **Móvil, sin diseño**: pantalla completa en columna, con fondo opaco (con el
  velo del 90 % el relato de la hoja se leía bajo el pie). Cabecera con el
  capítulo encima y nombre de 24 px con el contador; «Volver al mapa» como
  icono de 44 px (el texto, `sr-only`) y sin aviso de Esc. Foto y pie son un
  bloque centrado en el hueco, con el pie justo debajo de la foto: la foto va a
  todo el ancho y encoge si no cabe (la proporción, de `width`/`height` de los
  datos, le reserva el sitio mientras carga). Debajo, miniaturas de 72×48 con
  desplazamiento horizontal. Sin flechas laterales ni gesto de deslizar: las
  fotos se pasan con las miniaturas o el teclado.
- **La miniatura activa siempre a la vista**: en las dos tiras (galería y
  tarjeta, que con siete fotos o más también se desplaza) la activa lleva un
  `ref` estable, `revealThumb` (en `PhotoStrip.tsx`), que hace
  `scrollIntoView({ block: 'nearest', inline: 'nearest' })` al cambiar de foto
  o al montarse. Lo hace en el siguiente frame: la galería monta sus
  miniaturas con el diálogo aún cerrado (sin caja que desplazar) y lo abre
  justo después, en su efecto. Sin esa espera, al volver a abrir en la sexta
  foto la tira se quedaba al principio (comprobado: el e2e falla).
- **Desviaciones del diseño**: las miniaturas inactivas tienen el filo con la
  opacidad ya aplicada (`white/[0.066]`) porque la opacidad va en la foto y no
  en el botón, que apagaría el foco; el resultado es el mismo. Lo mismo en la
  tira de la tarjeta (`white/[0.072]`, 0,12 × 0,6), que lo tenía entero. Allí
  el filo de las inactivas sigue a 2 px, porque así está en Main (en Galeria va
  pegado). El foco de las miniaturas es el de la tarjeta: anillo y, además,
  otro por dentro. Hover de los botones con el «Encima» de Piezas (`#19242A` y
  borde al 14 %).
- **Funciones puras** con tests, en `panelText.ts`: `galleryLabel`,
  `galleryCounter` y `galleryThumbLabel`.
- **e2e** (`galería a pantalla completa`):
  - En los dos tamaños del diseño: se abre desde la tarjeta (escritorio) y
    desde la foto de la hoja desplegada (móvil); diálogo visible con su `h1`,
    capítulo, «Foto 1 de 6» con `aria-live`, figura con su pie y fecha, foco en
    «Volver al mapa» y seis miniaturas; detrás, el canvas del mapa visible y el
    título y la atribución del mapa grande ocultos; ArrowRight lleva a «Foto 2 de 6» con
    `aria-current` en la segunda; «Foto siguiente» (escritorio) o la tercera
    miniatura (móvil, donde no hay flechas laterales) llevan a la 3; nada se
    sale de la ventana; los extremos no dan la vuelta y, en escritorio,
    marcan `aria-disabled`; ni la URL ni el historial cambian; Esc cierra
    (solo un `close`, ningún `cancel`), el foco vuelve al botón de pantalla
    completa, las placas vuelven y la tarjeta se queda en la foto 3; y luego
    ArrowRight vuelve a cambiar de parada.
  - Solo en móvil: la sexta miniatura empieza fuera de la tira, entra entera
    al llegar a la sexta foto con las flechas y sigue entera al cerrar y volver
    a abrir; apaisado (844×390), sin flechas laterales, con la foto de más de
    150 px de alto y el pie dentro de la ventana.
  - Capturas nuevas `ref-galeria` a 1440×900 y 390×844.
- **Validación**: typecheck, 298 tests y build en verde; e2e 26 en verde y 6
  omitidos, sin errores de consola. Comparada píxel a píxel con Galeria, la
  captura de escritorio coincide en cabecera, botones, foto, pie y miniaturas;
  detrás del velo solo queda el mapa (con otro encuadre que el del diseño), y
  falta el minimapa, que es el paso 8. A 768, 800 y 880 px de ancho el
  capítulo cabe en una línea y el pie no toca las miniaturas.
- **Ronda de validación**: pidió siete ajustes, todos aplicados: la miniatura
  activa a la vista, el contador anunciado, el pie que desbordaba su fila en
  escritorio estrecho, el capítulo partido en dos líneas, las placas detrás del
  velo, el móvil apaisado con la disposición de escritorio y las flechas
  dentro del `figure` (con el pie lejos de la foto en móvil). El de quitar el
  hueco de 2 px al filo de las inactivas en la tarjeta no se aplicó: en Main
  lo tienen.

### Paso 8

- **Minimapa** (`GalleryMinimap.tsx`, nuevo): un segundo MapLibre, sin
  interacción (`interactive: false`, `keyboard: false`), abajo a la derecha de
  la galería, a 24 px, como en Galeria: un `figure` de 240 px con el mapa de
  240×150 (filo blanco al 12 %, radio 2) y, 8 px debajo, el nombre de la
  parada y sus coordenadas (`formatCoords`) en mono de 11 px. Usa el style del
  basemap activo sin la capa de referencia (`minimapStyle`), centrado en la
  parada a `MINIMAP_ZOOM` (7,6), con una sola
  source GeoJSON (el punto de la parada) y dos capas circle: halo de radio 13
  y punto de radio 6 en el color del capítulo (`palette.chapterColor`, que en
  Positron lo oscurece) con el borde de la paleta. Nunca marcadores de DOM.
- **Se crea al abrir y se quita al cerrar**: vive dentro del contenido de la
  galería, que solo existe con ella abierta; al desmontarse hace
  `map.remove()`, que suelta el contexto WebGL. Se crea en el siguiente frame
  (como `revealThumb`): el efecto del hijo corre antes que el `showModal()` del
  padre y un mapa creado a 0×0 se quedaba, al crecer, con la parada en una
  esquina (comprobado en la captura).
- **Solo en escritorio, sin WebGL en móvil**: ocultarlo con CSS no evitaría
  crear el contexto, así que no se monta fuera de `gallery-wide`.
  `isGalleryWide(ancho, alto)` (en `layout.ts`, la misma condición que la
  variante de `global.css`) se lee de la ventana con `useSyncExternalStore` y
  `resize`: si la ventana cambia con la galería abierta, el minimapa aparece o
  se va.
- **Atribución**: la del basemap activo, sin `compact` (el texto entero), en la
  esquina de abajo a la derecha del minimapa, en 10 px sobre placa al 78 %
  (`.gallery-minimap` en `global.css`; la de abajo a la izquierda es del mapa
  grande). En satélite ocupa dos líneas al pie del mapa; el punto queda libre.
  Es la desviación del diseño, que no la tiene.
- **Nombre accesible**: el canvas, que MapLibre marca como región, se llama
  «Ubicación de <parada> en el mapa» (`minimapLabel`, con la opción `locale`).
- **Zoom y fondo**: en `Galeria.png` la punta norte de Þingvallavatn roza el
  halo del punto y el minimapa abarca unos 40 km (unos 170 m por píxel), que
  con las teselas de 512 px de MapLibre a 64° N es el zoom 7,6. El minimapa es
  solo la foto, como en el diseño: `minimapStyle` quita la capa de referencia
  de Esri (sus topónimos tapaban el punto a esa escala) y deja la atribución,
  que viene de la source de la imagen. La foto del diseño es más clara: aquí
  lleva el velo del satélite (`raster-brightness-max`). La validación pidió
  este ajuste: el primer valor, 8,6, salía de la cuenta con teselas de 256 px
  y quedaba el doble de cerca.
- **Funciones puras** con tests: `minimapLayers`, `SOURCE_MINIMAP` y
  `MINIMAP_ZOOM` en `mapLayers.ts`, `isGalleryWide` en `layout.ts` y
  `minimapLabel` en `panelText.ts`.
- **e2e**:
  - En la prueba de la galería, los localizadores que ahora encuentran dos
    (`canvas.maplibregl-canvas`, `.maplibregl-ctrl-attrib`, `figcaption`) se
    acotan al mapa grande (`:not(dialog *)`) y a la figura de la foto; en
    escritorio el minimapa queda dentro de la ventana y no pisa ni el pie ni
    las miniaturas, y la captura espera a que pinte.
  - Nueva, `el minimapa se crea al abrir y se quita al cerrar`: cinco veces
    abrir y cerrar; en escritorio, dos `canvas` abierta (con la atribución de
    Esri visible dentro del diálogo) y uno al cerrar; en móvil, ninguno de más
    y sin minimapa. Después, en escritorio y en Positron, el minimapa lleva la
    atribución de CARTO y OpenStreetMap y ninguna de Esri, y al cerrar vuelve a
    quedar un canvas.
  - `ref-galeria` de escritorio, renovada.
- **Validación**: typecheck y 302 tests en verde; e2e 28 en verde y 6
  omitidos, sin errores de consola. Dos pasadas completas fallaron solo por la
  red (`Failed to fetch` de teselas de Esri y `networkidle` agotado en móvil,
  en pruebas que no abren la galería); repetidas, en verde. Comparada con
  Galeria, la captura coincide en tamaño, posición, placa, halo, punto y pie
  del minimapa.

### Paso 9

- **`docs/SPEC.md`** al día con la interfaz Basalto: §1 (mapa a sangre con
  placas, tarjeta, ficha de la vista general, raíl, hoja y galería); §3 (los
  campos nuevos del store, `openStory` y sus reglas, y que la URL solo refleja
  la parada); §3.4 (cámara: zoom de parada por tamaño, vista general con
  `maxZoom`, `cameraPadding` y por qué, atribución abajo a la izquierda, capas,
  halo y etiqueta); §3.5 (marcas `aria-hidden`, un único `slider`, días y
  teclado en `App` con `keyAction`); §3.6 entera (tarjeta flotante y ficha en
  escritorio, hoja de móvil con asa, alturas, `md:contents` y por qué la
  atribución sigue a la vista); §3.7 (capturas `ref-*`, solapes, fixture de
  consola y `pageerror`, fuentes, galería y liberación del WebGL del
  minimapa); §3.8 (colores por capítulo y tramo, variante de Positron a 3:1,
  punteado, glyphs, selector y velo del satélite); §3.10 nueva (galería y
  minimapa); §4 (`Trip.title`, `Photo.focus`); §6 (Fonts API con el proveedor
  de Google y el eje `opsz`); §7 (SLICE 10 «Rediseño Basalto» con sus
  criterios); §8 (sin transiciones, solo el vuelo de la cámara). Se quitan las
  afirmaciones que ya no valen: el panel que no flota, la ruta violeta y
  ámbar, «Ver más», «Vista general» con zoom 9 y la atribución de Positron como
  señal de carga en e2e.
- **`README.md`**: descripción de la interfaz Basalto, `trip.ts` y `focus` en
  «Añadir contenido», `npm run roads` en la tabla de comandos y enlace a esta
  bitácora. **`docs/captura.png`** nueva: la `ref-thingvellir` de escritorio
  (1440×900, satélite, tarjeta con foto y raíl).
- **`docs/TODO.md`**: no tenía nada que este rediseño cierre; no cambia.
- **Validación**: typecheck y tests en verde (sin cambios de código).

### Revisión final

Pasada de limpieza sobre todo el diff del rediseño, después del paso 9:

- **Cámara**: la decisión de cómo moverse (saltar, volar, encuadrar el viaje,
  solo cambiar el padding o retomar un vuelo cortado) sale de `MapView` a una
  función pura, `cameraMove` en `src/lib/camera.ts`, con sus tests. `MapView`
  solo ejecuta lo que devuelve. A mitad de un vuelo, el zoom de destino es el
  del vuelo y no el del alejamiento intermedio: pulsar deprisa ya no aleja el
  mapa poco a poco.
- **Teclado**: Esc sale de la vista general (`keyAction`), además de cerrar la
  galería.
- **Barra**: los dos botones de encuadre van en un grupo «Encuadre del mapa».
  El de la parada se llama «Centrar en la parada actual», para no chocar con el
  cursor de la timeline, que también se llama «Parada actual»; el texto visible
  sigue siendo el del diseño.
- **Código muerto**: se quitan `chapterBounds` y sus tests, y las constantes y
  tipos exportados que nadie importaba. `revealThumb` pasa a su propio fichero
  (`src/components/revealThumb.ts`) y `photoLabel` sirve para la tarjeta y la
  galería con su prefijo.
- **Minimapa**: su ancho es `--minimap-w` (`layoutCssVars`), del que cuelgan
  también el pie y las miniaturas de la galería.
- **Validación**: typecheck, 316 tests y e2e (28 en verde y 6 omitidos).

### Integración con `main`

Mientras se hacía el rediseño, `main` recibió el viaje completo (30 paradas en
6 capítulos, hasta el 9 de mayo), una timeline de móvil con fila de capítulos
y el favicon con la versión 1.0.0. Al integrarlo:

- **Datos**: se quedan los de `main`, con los `focus` de las fotos del paso 6.
- **Colores de los capítulos nuevos**, en la línea de la paleta Basalto (claros
  y algo apagados, ≥7:1 sobre la placa): violeta `#B7A3E8` (Glaciares del
  sureste), musgo `#9DC88D` (Este y norte), coral `#E8907A` (Oeste y
  Snæfellsnes) y brezo `#DE9CC4` (Reikiavik y despedida). En Positron se
  oscurecen solos con `darkenForContrast`.
- **Timeline**: se queda el raíl de Basalto. La fila de capítulos de móvil
  (`ChapterStrip`) se quita: el raíl de móvil ya enseña solo el capítulo
  activo y el contiguo, así que no se queda sin ancho con 6 capítulos. En
  escritorio, los plegados recortan su título con puntos suspensivos.
- **Página**: el favicon de `main` junto a las fuentes y el título del viaje.
- **e2e**: la última parada es ahora la vuelta al aeropuerto, sin fotos, que
  sirve también de prueba de la tarjeta sin foto; la leyenda tiene 6
  capítulos. Las capturas de referencia y `docs/captura.png` se rehacen con el
  viaje completo.

## Notas para el autor

- **Playwright**: el del repo pide `chromium_headless_shell-1234` y en esta
  máquina solo está el 1243. Hace falta `npx playwright install` para que
  `npm run test:e2e` funcione sin la config temporal de los validadores.
- **e2e y red**: las pruebas tiran de los CDN de Esri y Carto. Alguna pasada
  falla solo por la red (`Failed to fetch` de una tesela, `networkidle`
  agotado); repetida, sale en verde.
- **Partes sin diseño**, decididas aquí: el `‹` al capítulo anterior en el raíl
  de móvil, la galería de móvil y la vista general de móvil.
- **Desviaciones que quedan del diseño**:
  - La atribución del minimapa de la galería, que el diseño no tiene. Es
    condición de uso del basemap y no se puede quitar.
  - La vista general encuadra los tramos del viaje, no la isla entera: con las
    9 paradas de prueba queda más cerca que la de Vista-general. Se igualará
    sola cuando el viaje cubra la isla.
  - El velo del satélite se aproxima con `raster-brightness-max` 0,78 en vez de
    una capa de basalto al 22 %. La capa de referencia de Esri (topónimos y
    fronteras) se mantiene sin velo y aporta rótulos que el diseño no tiene.
  - La etiqueta de la parada en el mapa va en Montserrat y no en Schibsted
    Grotesk: son los glyphs que sirve Carto.
  - En Positron el color de capítulo se oscurece a 3:1 con `darkenForContrast`;
    el tono puede no coincidir exacto con el del lienzo.
- **Sin hacer, a propósito**: darle la vuelta a la etiqueta de la parada cuando
  cae cerca de la tarjeta. Con el padding de cámara no ha hecho falta.
- **Pendiente de la pasada final**: revisión del diff completo de la rama y
  recorrido manual de las 9 paradas en `npm run preview`.
