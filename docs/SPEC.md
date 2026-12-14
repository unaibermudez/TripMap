# TripMap — Especificación

Sitio web para narrar un viaje como una secuencia de paradas sobre un mapa.
Documento de referencia para futuras sesiones: recoge el contexto y todas las
decisiones tomadas.

> El encargo original era un viaje concreto de varios años por África. El
> proyecto se reenfocó a viajes en general, pero **la escala de aquel encargo se
> mantiene como objetivo de diseño**, porque es la que justifica buena parte de
> las decisiones de este documento (§2.5, §3.5 y §9). No es una
> descripción del contenido que hay hoy en el repo, que es una prueba de tres días.

## 1. Producto

El mapa ocupa la pantalla entera y todo lo demás flota encima como placas
oscuras. Es el diseño «Basalto» (SLICE 10, §7): tema oscuro, títulos en serif
y datos en monoespaciada.

- **Portada**, al entrar sin `?stop=`: el viaje entero en sus colores, una
  placa con el título, las fechas, un resumen y las cifras (días, paradas,
  capítulos), y una sola acción principal, «Empezar el viaje» (o `→`). La
  leyenda de capítulos deja empezar por cualquiera. Con `?stop=` se entra
  directo en la parada.
- **Mapa interactivo**, a sangre. Dibuja la ruta aproximada del viaje en el
  color de cada capítulo, punteada donde aún no se ha llegado, y marca las
  paradas. La siguiente parada lleva un anillo fino y, al pasar el ratón por
  una parada, un tooltip dice su nombre y su fecha. Arriba a la izquierda, el título del viaje; al lado, una barra para
  encuadrar la parada actual o el viaje entero y para elegir el tipo de mapa.
- **Tarjeta de la parada**, a la derecha en escritorio: una barra de progreso
  del viaje, la cabecera del capítulo en su primera parada, foto, miniaturas,
  fechas y texto. Abajo, la acción principal: «Siguiente parada» rellena con
  el color del capítulo y el nombre de a dónde lleva; «Anterior» es un enlace
  secundario (en la primera parada, «Volver a la portada»). En la última
  parada la principal pasa a «Ver el viaje entero» y el relato termina con
  una tarjeta de cierre. En la **vista
  general** del viaje la sustituye una ficha pequeña de la parada, con la
  leyenda de capítulos.
- **Raíl de la línea de tiempo**, abajo. Permite avanzar y retroceder por el
  viaje y está sincronizado con el mapa en ambos sentidos.
- **En móvil**, el raíl y la parada van en una hoja inferior que se despliega
  tocando o arrastrando su asa. Recogida enseña el título, una miniatura y
  la acción principal.
- **Pistas de uso que se enseñan una vez** y se recuerdan en `localStorage`:
  «Desliza hacia arriba para leer el relato» en el asa de móvil y «← → para
  moverte por el viaje» en la tarjeta de escritorio. Nunca un tutorial.
- **Galería a pantalla completa** con las fotos de la parada, sobre el mapa
  velado y con un minimapa que sitúa la parada.

Volumen objetivo: más de 100 paradas agrupadas en capítulos (por país o por
bloque narrativo), y varios cientos de fotos. **Es la escala para la que se
diseña, no la que hay cargada**: el contenido actual son 30 paradas reales de un viaje de once días a Islandia.
Lo introduce el autor a mano en el repositorio.

## 2. Decisiones cerradas

No se cuestionan ni se cambian sin acuerdo explícito. Las secciones 2.1 a 2.5
vienen del encargo original; de la 2.6 en adelante se resolvieron durante el
diseño y se documenta el porqué.

### 2.1 Sitio estático

No hay backend, ni base de datos, ni auth, ni usuarios. Todo el contenido vive
en el repo y se resuelve en build time. **Si en algún momento parece que hace
falta un servidor, hay que parar y preguntar antes de seguir.**

### 2.2 Stack

| Pieza | Elección |
| --- | --- |
| Framework | Astro con islas de React |
| Lenguaje | TypeScript estricto |
| Mapa | MapLibre GL JS |
| Geometría | Turf.js |
| Estado | Zustand |
| Validación | Zod |
| Tests unitarios | Vitest |
| Verificación visual | Playwright |
| Estilos | Tailwind |

### 2.3 Basemap

Dos basemaps: Positron, estilo sobrio en tonos grises (Carto, o equivalente sin
token), y una vista de satélite (§3.8). Carto Positron sirve su style JSON sin
token, pero **exige mantener la atribución de OpenStreetMap y CARTO** mientras
esté activo; el satélite exige la atribución de Esri.

**El basemap de partida es el satélite.** Positron sigue disponible como
alternativa desde el selector.

### 2.4 Ruta

La ruta **no** se dibuja a mano tramo a tramo. Se genera a partir de la
secuencia de coordenadas de las paradas, suavizada con `turf.bezierSpline`.

Cada leg admite un array opcional `via` con waypoints intermedios. Se usa
**solo** para corregir los tramos donde la curva quede mal: cruza el mar,
atraviesa un país por el que no se pasó.

### 2.5 Marcadores

Se pintan como GeoJSON source con circle o symbol layers. **Nunca**
`maplibregl.Marker` de DOM: con más de 100 puntos rinde mal.

### 2.6 El spline se calcula por leg, no sobre la ruta global

Cada leg genera su propia geometría (`[from, ...via, to]` → `bezierSpline`) y
después se concatenan.

**Por qué.** Aplicar el spline a la polilínea completa de las 100+ paradas como
una sola línea tiene dos problemas: la curva resultante deja de pasar
exactamente por las paradas, y "ruta parcial hasta el índice N" pierde su punto
de corte exacto. Con el spline por leg, cada parada cae exactamente sobre la
línea, la ruta parcial es la concatenación de los primeros N legs, y un `via`
mal puesto solo estropea su tramo en vez de deformar la curva global.

**Coste aceptado.** Las uniones entre legs tienen un pequeño quiebre angular en
vez de ser suaves. A la escala de un mapa continental no se aprecia.

**Caso a tratar explícitamente.** Un leg sin `via` son 2 puntos, y
`bezierSpline` con 2 coordenadas devuelve una recta. Tiene que estar cubierto
por un test: con el fixture de 8 paradas es el caso mayoritario.

### 2.7 El orden canónico de las paradas es su posición en el fichero

`currentStopIndex` indexa el array de stops tal como está escrito en
`src/data`. **No** se reordena por `dateStart`.

**Por qué.** El autor controla el orden narrativo directamente, sin depender de
que las fechas sean exactas ni de cómo se resuelven los empates. Un viaje real
tiene idas y vueltas, solapamientos y fechas aproximadas; el orden del fichero
es explícito y editable.

**El loader valida** que exista exactamente un leg entre cada par de paradas
consecutivas, y que su `fromStopId`/`toStopId` coincidan con ese orden. Si la
cadena está rota, duplicada o desordenada, falla con un error que nombra las
paradas implicadas.

### 2.8 La timeline usa escala uniforme por índice

Cada parada ocupa el mismo ancho, independientemente de cuánto se estuvo en
ella. Las fechas aparecen como etiquetas, no como métrica de posición.

**Por qué.** Con un viaje de varios años, una escala temporal real deja huecos
enormes: tres meses en un sitio y dos días en el siguiente harían la mayoría de
paradas inclicables. La timeline es un control de navegación, no un gráfico.

### 2.9 El `mode` del leg decide cómo se dibuja el tramo

Revierte la decisión original de la v1 ("el `mode` no cambia el render"), a
petición explícita del autor. No hace falta ningún campo nuevo en los datos:
`leg.mode` ya era "cómo se llegó a esta parada"; lo que cambia es que ahora el
mapa lo lee.

Tres fuentes de geometría por leg, en este orden de prioridad (detalle técnico
en §9):

1. **Avión, tren o barco → arco de gran círculo.** Ninguno de los tres sigue
   una carretera, así que se dibujan como una curva suave entre las dos
   paradas en vez del spline decorativo.
2. **Coche o bus → carretera real**, si `npm run roads` ya generó la geometría
   para ese leg (§9). Si no la ha generado todavía, cae al punto 3.
3. **El resto → el spline decorativo de siempre** (§2.4, §2.6), sin cambios.

**Por qué el arco también en tren y barco.** Ninguno de los dos sigue una
carretera, y el motor de rutas usado (§9) solo tiene perfil de conducción: no
hay una alternativa mejor sin montar infraestructura propia.

Sea cual sea la fuente, el primer y último punto se fuerzan siempre a la
coordenada exacta de la parada (`snapEndpoints` en `src/lib/route.ts`): la
garantía de §2.6 de que cada parada cae exactamente sobre la línea no depende
de qué generó el tramo.

## 3. Arquitectura

**Esta es la regla más importante.**

Existe **un único estado central**. El mapa, la timeline y el panel de
contenido leen de él y escriben en él. Nunca se comunican entre sí
directamente ni se sincronizan con efectos cruzados.

El estado (`src/lib/store.ts`) contiene:

- `currentStopIndex`, la parada activa.
- El capítulo activo, que **no** se guarda: se deriva de
  `stops[currentStopIndex].chapterId` (`selectCurrentChapter`).
- `basemapId`, el tipo de mapa (§3.8).
- `isScrubbing`, mientras se arrastra la timeline (§3.3).
- `isPanelOpen`, la hoja de móvil desplegada (§3.6).
- `isOverview`, la vista general del viaje entero (§3.4, §3.6).
- `photoIndex`, la foto visible de la parada activa.
- `isGalleryOpen`, la galería a pantalla completa (§3.10).

Todas las formas de navegar hacen exactamente lo mismo, cambiar
`currentStopIndex`:

- click en un pin del mapa
- click o arrastre en la timeline
- flechas del teclado
- botones de anterior y siguiente
- parámetro de la URL

Lo mismo con el resto del estado: la barra del mapa, la ficha de la vista
general, el asa de la hoja, las miniaturas y la galería solo disparan
acciones del store, y quien tenga que reaccionar (la cámara, el diálogo) lo
lee de ahí.

### 3.1 Una isla raíz, no tres

Mapa, timeline, panel y galería viven dentro de una única isla
`<App client:load>`.

**Por qué.** Tres islas separadas sí compartirían el módulo de Zustand (mismo
grafo ESM en la misma página), pero son tres hidrataciones para lo que es una
sola app interactiva, y una fuente de fallos sutiles si alguna vez cambia la
estrategia de bundling. No cambia nada de la arquitectura de estado único.

### 3.2 La URL refleja el estado como `?stop=<id>`

Se usa el `id` de la parada, no el índice: los índices se desplazan al insertar
contenido y romperían los enlaces compartidos.

**Historial.** La navegación discreta (click en un pin, click en la timeline,
flechas, botones anterior/siguiente) hace `pushState`. El arrastre del cursor
de la timeline hace `replaceState` mientras dura, y `pushState` al soltar.

**Por qué.** Si cada cambio de `currentStopIndex` empujara al historial,
arrastrar el cursor metería decenas de entradas y el botón atrás quedaría
inservible.

**Al cargar**, si `?stop=` trae un id que no existe se cae al índice 0 y se
limpia el parámetro. Al ser un sitio estático, esto se resuelve en cliente
durante la hidratación.

**La portada es la URL sin parámetro.** Si la app tiene portada (`hasIntro`),
entrar en ella o salir es navegar: empezar el viaje empuja `?stop=<primera>`,
volver a la portada empuja la URL limpia y atrás hasta una entrada sin
parámetro vuelve a la portada. Sin portada (los tests de `urlSync` que la
apagan), esa entrada lleva a la primera parada como antes.

**Solo la parada va a la URL.** `urlSync.ts` reacciona únicamente a
`currentStopIndex` e `isScrubbing`. La vista general, la foto visible, la
galería, la hoja de móvil y el tipo de mapa no tocan ni la URL ni el
historial, tampoco durante un arrastre: son maneras de mirar la parada, no
navegación, y el botón de atrás tiene que seguir yendo a la parada anterior.
Lo cubren tests de `urlSync`.

### 3.3 Las acciones navegan por índice; la URL traduce

Decisiones del SLICE 3.

- **`goToStop` recibe el índice**, no el id. El índice es el estado, y tanto el
  mapa como la timeline lo tienen a mano. La traducción id ↔ índice ocurre solo
  en la capa que habla con la URL, que es la única que necesita ids (§3.2).
- **Una acción que no mueve el índice no avisa a los suscriptores.** Si lo
  hiciera, cada click en la parada ya activa metería una entrada de historial.
- **El arrastre es estado, no un argumento.** `isScrubbing`, con
  `startScrub`/`endScrub`, en vez de pasarle a `goToStop` cómo debe escribir en
  el historial. Así el mapa también podrá saltarse el `flyTo` mientras dura el
  arrastre sin que la timeline se lo tenga que contar.
- **Al soltar el cursor se restaura la URL previa antes de empujar la final.**
  Los `replaceState` del arrastre han ido pisando la entrada desde la que se
  empezó; devolvérsela y empujar encima la parada final deja el historial en
  `[donde estaba] [donde ha soltado]`, que es lo que hace útil al botón de
  atrás. Un arrastre que acaba donde empezó no deja rastro.

Decisiones del SLICE 10, sobre el estado que trajo el rediseño:

- **Cambiar de parada reinicia lo que dependía de la anterior, en un solo
  `set`.** Un `goToStop` que mueve el índice pone a la vez `photoIndex` a 0,
  cierra la galería y sale de la vista general. En pasos separados, algún
  suscriptor vería la foto o la galería de una parada aplicadas a otra.
- **Elegir la parada que ya está activa solo saca de la vista general.** No
  mueve el índice, así que sigue sin avisar a la capa de URL (y sin entrada de
  historial); pero un click en el punto de la parada activa, en el mapa o en
  la timeline, o la flecha derecha en la última parada, sí devuelven a la
  parada desde la vista general. Los botones de los extremos del viaje
  («Inicio del viaje», «Fin del viaje») no hacen nada, y lo comprueban ellos
  mismos (§3.6).
- **Vista general.** `showOverview` la activa y recoge la hoja de móvil, para
  que se vea el viaje entero; `exitOverview` la quita. `openStory` es lo que
  hacen la ficha de la vista general y el asa de la hoja al desplegarse: sale
  de la vista general y despliega la hoja. En escritorio la hoja no se mira,
  así que equivale a salir de la vista general. `togglePanel` sigue siendo el
  de recoger la hoja.
- **Fotos.** `setPhoto`, `nextPhoto` y `prevPhoto` se recortan a las fotos de
  la parada activa, sin dar la vuelta. En una parada sin fotos no hacen nada,
  igual que `openGallery`. `openGallery(i)` abre en la foto `i`, y sin
  argumento en la visible; `closeGallery` la cierra. `selectCurrentPhoto` da
  la foto visible o `null`.
- **Ninguna acción avisa si no cambia nada**, igual que `goToStop` (arriba) y
  `setBasemap` (§3.8). En la galería esto es lo que evita que el diálogo se
  cierre dos veces (§3.10).

### 3.4 El mapa es un suscriptor del store, nunca una fuente de verdad

Decisiones del SLICE 4, revisadas en el SLICE 10.

- **La instancia de MapLibre se crea una sola vez** y vive en una ref. React
  renderiza un `div` vacío; todo lo demás son llamadas imperativas desde
  efectos. Los datos que alimentan las capas (`legGeometries`,
  `legsCollection`, `stopsCollection`) se calculan una vez por viaje con
  `useMemo`, no por render.
- **Cambiar de parada es solo `setFilter`.** Hay dos sources GeoJSON, una
  línea por tramo y un punto por parada, y todas las capas que dependen de la
  parada actual se separan con filtros por `index` (`filtersFor`, en
  `src/lib/mapLayers.ts`): el leg `k` está recorrido cuando `k < index`, igual
  que las paradas visitadas. Cambiar de parada no vuelve a enviar datos al
  worker, así que cuesta lo mismo con 10 paradas que con 1000.
- **Las capas, de abajo arriba** (`tripLayers`): un casing ancho bajo todos
  los tramos, que separa la ruta del fondo; los tramos recorridos, en el color
  del capítulo; los pendientes, punteados; el halo de la parada actual; las
  paradas visitadas, las pendientes y la actual; y el nombre de la actual, una
  capa symbol a la derecha del punto. Los colores, en §3.8.
  - **Lo pendiente va encima de lo recorrido**, para que no desaparezca
    cuando la ruta vuelve por donde ya pasó (Gullfoss → Úthlíð).
  - **El punteado es `line-dasharray [0, 3]` con remate redondo**: un trazo
    de longitud cero con remate redondo se pinta como un punto.
  - **La etiqueta va en una línea** (`text-max-width` alto: si no, MapLibre
    parte los nombres de más de 10 em) y se muestra aunque tape rótulos del
    fondo, porque es la parada que se está mirando. Necesita glyphs (§3.8).
- **El índice viaja en las propiedades del feature.** MapLibre las entrega sin
  tipar, así que se validan en `stopIndexOf` (`src/lib/mapData.ts`, con tests)
  antes de llamar a `goToStop`. Así no entra ningún `any` en el componente.
- **La cámara la lleva un único efecto**, que sigue al store: la parada
  activa, la vista general y lo que tapan las placas. Compara con el último
  encuadre y solo mueve la cámara si algo ha cambiado.
  - El primer encuadre y el arrastre de la timeline saltan (`jumpTo`); cambiar
    de parada o entrar y salir de la vista general vuela (1500 ms). El
    componente lee `isScrubbing` del store de forma imperativa en el momento
    de mover la cámara, no como estado de React: un cambio de `isScrubbing` no
    debe repintar el mapa.
  - Si solo cambia lo que tapan las placas (la hoja de móvil, el tamaño de la
    ventana), reencuadra sin animación. Con un vuelo en marcha no lo corta con
    un `jumpTo`: lo retoma hacia el mismo destino con el padding nuevo.
- **El padding de la cámara es el hueco libre de placas** (`cameraPadding`, en
  `src/lib/layout.ts`): así la parada enfocada cae en el centro de lo que se
  ve, no debajo de la tarjeta. En escritorio: arriba el título (más la barra,
  si va debajo de él), a la derecha la tarjeta y dos márgenes (496 px; 388 en
  la vista general, con la ficha), abajo el raíl y dos márgenes (132) y 24 a
  la izquierda. En móvil: arriba el título, 12 a cada lado (simétrico: la
  columna de iconos queda arriba, lejos de la parada) y abajo la hoja,
  recogida o a media altura. Son las mismas medidas que lee el CSS (§3.6).
  `MapView` mide su contenedor en cada `resize` de MapLibre.
- **Zoom de parada** (`focusZoom`): 7,35 en escritorio y 6,2 en móvil, medidos
  sobre las distancias entre paradas de las referencias del diseño. Se aplica
  al arrancar y al volver de la vista general; entre paradas se respeta el
  zoom que haya puesto el usuario.
- **La vista general encuadra el viaje entero** (`fitTrip`): `fitBounds` de
  `tripBounds` (todas las paradas y todos los tramos) con el padding de la
  cámara y un margen más.
  - `fitBounds` suma su padding al que ya tiene la cámara, así que se le pasa
    la diferencia (`paddingDelta`), que puede ser negativa. Cambiar antes el
    de la cámara daría un salto antes de volar.
  - Nunca se acerca más que un punto de zoom por debajo del de parada
    (`overviewMaxZoom`): un viaje corto no debe verse más cerca en la vista
    general que en una parada.
- **La barra de encuadre pasa por el store.** «Todo el viaje» llama a
  `showOverview` y «Parada actual» a `exitOverview`; los dos llevan
  `aria-pressed` y la cámara reacciona al estado. Si ya se está en ese estado,
  el botón vuelve a encuadrar por si el usuario ha desplazado el mapa: eso no
  cambia ningún estado, solo la cámara, así que esos callbacks viven en
  `MapView`, que es quien tiene la instancia.
- **El vuelo no es `essential`**, de modo que quien tenga activado
  `prefers-reduced-motion` obtiene un salto en vez de un vuelo.
- **La atribución va abajo a la izquierda.** Se quita la automática
  (`attributionControl: false`) y se añade un `AttributionControl` sin
  compactar en `bottom-left`, para que el texto se lea entero sin pulsar nada.
  Lo que dice sigue saliendo de las sources de cada style (§2.3, §3.8). Su
  sitio lo pone `global.css` con las variables del armazón (§3.6): en
  escritorio, 8 px sobre el raíl, desde el margen izquierdo hasta la tarjeta
  (o hasta la leyenda, en la vista general); en móvil, 6 px sobre la hoja, y
  la sigue mientras se arrastra. Lleva fondo de placa, texto de 11 px (10 en
  móvil) y los enlaces subrayados.

### 3.5 La timeline abre un solo capítulo y colapsa el resto

Decisiones del SLICE 5, revisadas después a petición del autor (la versión
inicial repartía todos los capítulos en una pista única; con varios capítulos
largos las paradas dejaban de caber) y otra vez en el SLICE 10, que la
convirtió en el raíl de Basalto.

- **Un raíl de placa oscura**: de 84 px en escritorio, abajo, de margen a
  margen hasta la tarjeta (hasta el margen derecho en la vista general); de
  44 px en móvil, dentro de la hoja (§3.6).
- **El capítulo activo se abre; los demás se colapsan a los lados.** Los
  colapsados son botones que llevan a su primera parada. En escritorio
  muestran su título y un punto por parada: los anteriores, en su color; los
  posteriores, en gris y con sus fechas. En móvil solo se ven los contiguos:
  el anterior es una flecha `‹` y el siguiente, su título con `›`. El
  capítulo abierto se queda con el ancho sobrante, y los colapsados se
  encogen antes que él. Lleva su título en su color, sus fechas cortas
  (`formatShortRange`, solo en escritorio) y la pista.
- **La pista**, en escritorio: las etiquetas de día, la línea, el tramo
  recorrido en el color del capítulo hasta la parada actual, una marca por
  parada (recorrida, actual o pendiente) y, debajo, el nombre de la parada
  actual. En móvil, solo la línea y las marcas.
  - **Una etiqueta por día** (`dayMarks`), en la primera parada de cada
    `dateStart`. Si cae a menos de dos franjas de la anterior que se muestra,
    se omite: con la escala uniforme (§2.8), dos días seguidos de una sola
    parada pisarían sus etiquetas.
  - **El nombre de la parada actual** va centrado bajo su marca, salvo en los
    extremos, donde se abre hacia dentro (`labelAlign`). Si no cabe en lo que
    le queda de pista (`labelRoom`), se recorta con puntos suspensivos en vez
    de alargar el scroll.
- **La escala sigue siendo uniforme por índice (§2.8), dentro del capítulo
  abierto.** Cada parada mide lo mismo; las marcas se sitúan en
  `(índice local + 0.5) / paradas del capítulo`.
- **El arrastre cubre solo el capítulo abierto.** Para cambiar de capítulo están
  los capítulos colapsados, las flechas del teclado y los botones del panel;
  entonces el capítulo abierto cambia solo, porque se deriva de la parada activa
  (§3). No hay un estado de "capítulo abierto" aparte. El cursor y el
  `aria-valuemin`/`aria-valuemax` del `slider` se expresan en índices globales.
- **Un click es un arrastre de longitud cero.** El mismo `pointerdown` hace
  `startScrub` y el salto, y el `pointerup` hace `endScrub`; la capa de URL ya
  convierte eso en una única entrada de historial (§3.3). No hace falta un
  manejador de click aparte que duplique la traducción de posición a índice.
- **El teclado se atiende una sola vez, en `App`**: un listener de `keydown` en
  `window` que pasa la tecla y el estado a `keyAction` (`src/lib/keyboard.ts`,
  lógica pura con tests) y llama a la acción que devuelve, con
  `preventDefault`. Las flechas cambian de parada; con la galería abierta,
  cambian de foto, y Esc la cierra (§3.10). Con Alt, Ctrl o Meta no hace nada:
  son atajos del navegador (Alt+← es «atrás»). Ningún componente trata las
  flechas por su cuenta: el listener no mira `defaultPrevented`, así que las
  movería dos veces.
- **El mapa no atiende las flechas** (`keyboard: false`). El canvas de
  MapLibre las procesa antes de que lleguen a `window` en cuanto tiene el
  foco, así que después de hacer click en un pin las flechas habrían
  desplazado el mapa en vez de cambiar de parada.
- **La pista de paradas es un `slider` de ARIA, y los capítulos botones.** Con
  más de 100 paradas, un botón por parada llenaría el tabulador de paradas; el
  `slider` es una sola parada de foco y las flechas ya son su interacción
  natural. Su `aria-valuetext` es el nombre de la parada. Las marcas, los días
  y el nombre son decorado `aria-hidden` dentro del `slider`, no botones: el
  click y el arrastre salen del propio `slider` (`stopIndexAtRatio`). Los
  capítulos son una docena y sí son botones.
- **Cada parada tiene al menos 28 px de pista**, lo justo para acertarle con
  el dedo. Con pocas paradas la pista se estira hasta llenar el ancho; con
  muchas, se desplaza en horizontal.
- **El desplazamiento automático solo corrige cuando hace falta**
  (`scrollLeftFor`): si la parada activa ya está a la vista con un hueco de dos
  franjas a los lados, no se toca nada. Centrar en cada cambio movería la pista
  bajo el dedo durante el arrastre.
- **Las fechas se parten a mano en `src/lib/dates.ts`.** Son días de calendario:
  pasarlas por `Date` las interpreta como medianoche UTC y las muestra corridas
  un día en cualquier huso al oeste de Greenwich.

### 3.6 El panel es el mismo marcado en escritorio y en móvil

Decisiones del SLICE 6, rehechas en el SLICE 10: el panel pasa a flotar sobre
el mapa, como tarjeta en escritorio y como hoja superpuesta en móvil.

**El armazón.** El mapa va a sangre y todo lo demás flota encima como placas
(`App.tsx`).

- **Las medidas tienen una sola fuente**, `src/lib/layout.ts` (con tests).
  `layoutCssVars` las pone como variables CSS en la raíz de la isla
  (`--margin`, `--plates-right`, `--sheet-h`, `--attrib-bottom`…) y
  `cameraPadding` las usa para encuadrar (§3.4). El CSS y la cámara no pueden
  discrepar sobre lo que tapa cada placa.
- **El mismo marcado en los dos tamaños, con variantes `md:`** de Tailwind.
  No hay media query en JavaScript: consultarla en el cliente obligaría a un
  primer render sin saber el ancho y a arrastrar un listener de `resize`, y la
  diferencia entre los dos modos es de disposición. En escritorio la hoja de
  móvil es `display: contents`: el raíl y la tarjeta se colocan solos y el asa
  no se ve. No lleva rol propio; los landmarks son sus hijos. Solo miran el
  tamaño desde JavaScript la cámara, para encuadrar (§3.4), y el minimapa de
  la galería, para no crear un contexto WebGL que no se va a ver (§3.10).
- **Escritorio**, con 24 px de margen: el título del viaje arriba a la
  izquierda (`TripTitle`: rótulo, nombre en Newsreader de 36 px y fechas con
  año; 106 px de alto), la tarjeta de 448 px a la derecha, de arriba abajo, y
  el raíl abajo, hasta la tarjeta. La barra de encuadre y tipo de mapa va en la
  fila del título, a la izquierda de la tarjeta, desde 1140 px
  (`WIDE_MIN_WIDTH`, el breakpoint `wide`). Por debajo, título, barra y
  tarjeta no caben en una fila: la barra baja 12 px bajo el título y los dos
  botones de encuadre se quedan en icono, con el texto en `sr-only`.
- **Móvil**, con 12 px de margen: el título en una línea (22 px, fechas
  cortas) arriba a la izquierda, una columna de tres iconos de 44 px arriba a
  la derecha (parada actual, todo el viaje y «Cambiar a mapa» / «Cambiar a
  satélite») y la hoja abajo.

**La tarjeta de escritorio** (`StopPanel`, el `aside` «Detalle de la
parada») es solo el marco. Cada pieza es un componente con una
responsabilidad:

- **`StopHero`**: la foto visible, de 264 px de alto, recortada con su
  encuadre (`focus`, §4); el contador («2 / 6», solo con más de una foto); el
  botón «Ver las fotos a pantalla completa», que abre la galería en esa foto;
  y el pie. Es un `figure`: con pie, la foto lleva `alt=""` y la nombra el
  `figcaption`, para que el lector no la lea dos veces; sin pie, «Foto de
  <parada>». Una parada sin fotos no lleva nada de esto.
- **`PhotoStrip`**: miniaturas de 52×44 con `aria-current` en la activa.
  Elegir una es `setPhoto`, que no toca la URL (§3.2). Van con `key` por
  posición: al cambiar de parada los botones se reutilizan y el que tenía el
  foco lo conserva. La opacidad de las inactivas va en la foto y no en el
  botón, que apagaría también el anillo de foco.
- **`StopMeta`**: una línea en mono con el capítulo en su color y «Parada 04 /
  09»; el título en un `h2` de Newsreader de 32 px; y una línea de datos con el
  lugar, la fecha, las coordenadas y cómo se llegó (`TravelModeIcon` y
  «Llegada en coche»).
- **El relato** en markdown (abajo).
- **`StopNav`**: «Anterior» y «Siguiente» con el nombre de la parada a la que
  llevan, en 76 px. En los extremos dicen «Inicio del viaje» o «Fin del
  viaje», apagados. No llevan `disabled`, que le quitaría el foco a quien
  acaba de pulsar el botón, sino `aria-disabled` y un click que no hace nada.
  Hay un único botón «Siguiente» en toda la página, en los dos tamaños.

**Cada parada se lee desde arriba.** Lo que se desplaza es un único
contenedor, el mismo en los dos tamaños, con la parada como `key`: al cambiar
de parada se monta de nuevo, con el scroll arriba, sin ningún efecto. En
escritorio solo se desplaza el relato; la foto y las miniaturas van fuera,
encima, para que no se rehagan al cambiar de parada y no pierdan el foco. En
móvil se desplazan la foto y el relato juntos, así que `StopHero` se pinta dos
veces, una por tamaño. Nunca se ven las dos: lo que está en `display: none`
no entra en el árbol de accesibilidad.

**La vista general de escritorio** cambia la tarjeta entera, navegación
incluida, por la ficha de la parada (`OverviewChip`): una placa de 340 px
arriba a la derecha, bajo la barra, con la foto, el capítulo, el nombre y el
título. Es un botón, «Abrir el relato de <parada>», que llama a `openStory`.
Como la ficha desaparece al pulsarla, el foco pasa al título del relato en el
siguiente frame. Abajo a la derecha, sobre el raíl y del mismo ancho, la
leyenda de capítulos (`ChaptersLegend`: color, título, fechas y número de
paradas), que es la clave de los colores de la ruta cuando se ve entera. La
barra y el raíl llegan entonces hasta el margen derecho, y las placas se
hacen algo más opacas.

**La hoja de móvil** (`BottomSheet`) lleva el asa, el raíl y la parada, y se
superpone al mapa.

- **Recogida mide 248 px**: el asa (18), el raíl (44), la cabecera de la
  parada (lugar y día, «03 / 09» y el título) y la navegación (56). En la
  vista general, la ficha ocupa el sitio de la cabecera. **A media altura**
  mide `max(248, min(560, 100dvh − 200))`: 560 px, salvo que no queden
  200 px de mapa encima. Desplegada enseña, en un solo desplazamiento, la foto
  de 196 px a todo el ancho, el pie, la cabecera, los datos y el relato.
  En móvil no hay miniaturas: las fotos se pasan en la galería.
- **Empieza recogida y su estado vive en el store** (`isPanelOpen`). En un
  móvil lo primero que hay que ver es el mapa. En escritorio nadie mira ese
  estado.
- **El asa es un `button`** con `aria-expanded`, `aria-controls` y «Desplegar
  el relato» / «Recoger el relato». Se ve de 18 px pero se toca en 24. Un toque
  o el teclado la alternan. Desplegarla es `openStory`, que en la vista general
  además sale de ella, igual que la ficha; recogerla es `togglePanel`.
- **También se arrastra.** Mientras dura el arrastre (solo con el puntero
  principal) la altura sigue al dedo y vive en `App`, no en el store: de ella
  cuelga `--sheet-h`, que también mueve la atribución. En cuanto pasa de la
  altura recogida se enseña el cuerpo (`data-expanding`), para que la hoja no
  suba vacía. Al soltar encaja en la altura más cercana (`snapSheetOpen`), y
  eso es lo único que llega al store. Un arrastre corto no la mueve.
- **Sin transición**: la hoja cambia de altura de golpe (§8).
- **El `click` que sigue a un arrastre con ratón no alterna.** Con el dedo ese
  `click` no llega, así que el descarte se olvida en el siguiente
  `pointerdown`; el de teclado (`detail` 0) nunca se descarta.
- **Los botones de anterior y siguiente están fuera de la parte plegable.** Se
  puede recorrer el viaje con la hoja recogida, sin perder el mapa de vista.

**La atribución se ve entera en todos los estados**, porque es la condición
de uso del basemap (§2.3). Antes el panel no flotaba precisamente para no
taparla; ahora flota porque la atribución se ha ido abajo a la izquierda y se
mueve con las placas (§3.4):

- en escritorio, sobre el raíl y hasta la tarjeta, o hasta la leyenda en la
  vista general;
- en móvil, sobre la hoja, recogida, a media altura o mientras se arrastra;
- la hoja va por encima de los controles de MapLibre (`z-index` 3), así que la
  atribución nunca pinta sobre ella;
- con la galería abierta, la del mapa grande se oculta con las placas: en
  escritorio la lleva el minimapa, del mismo basemap, y en móvil el fondo es
  opaco y el mapa no se ve (§3.10).

El e2e lo comprueba en cada estado (§3.7).

**Lo que no cambia:**

- **El markdown se resuelve en `src/lib/markdown.ts` y se pinta como elementos
  de React**, nunca con HTML inyectado. Es un subconjunto deliberado —párrafos,
  negrita, cursiva y enlaces— en vez de una dependencia de markdown: es lo que
  necesita el cuerpo de una parada, es lógica pura y se testea sin DOM (§5). Lo
  que no reconoce se queda literal.
- **La llegada a la parada se saca del leg anterior** (`arrivalLeg`), que es el
  que termina en ella según el orden canónico (§2.7). La primera parada no tiene
  llegada.

### 3.7 La verificación visual va contra el build, en su propio puerto

Decisiones del SLICE 7.

- **El servidor de e2e usa el puerto 4322 y siempre reconstruye**
  (`reuseExistingServer: false`). Con el 4321 por defecto, Playwright encontraba
  el `astro dev` que el autor ya tenía abierto, lo reutilizaba y verificaba ese:
  las capturas salían con la barra de herramientas de Astro tapando la timeline
  y el build de producción no llegaba a ejecutarse nunca.
- **Chromium se lanza con `--enable-unsafe-swiftshader`.** Sin GPU, Chrome cae
  en SwiftShader, pero desde la 125 lo considera inseguro y no llega a crear el
  contexto: MapLibre no pinta nada y el mapa sale en blanco sin ningún error.
  Es el riesgo conocido del slice, y este flag es lo que lo evita.
- **El mapa en blanco se detecta por el peso del PNG del canvas.** Un color
  plano se comprime a unos cientos de bytes y el mapa pintado pasa de cien mil,
  así que el umbral separa los dos casos sin decodificar la imagen ni depender
  de `preserveDrawingBuffer`, que MapLibre no activa.
- **La atribución es la señal de que el style ha cargado.** Aparece cuando el
  style del basemap se ha descargado y parseado, o sea cuando las capas ya
  están puestas: el enlace a Esri para el satélite, que es el de partida, y los
  de CARTO y OpenStreetMap para Positron.
- **El desbordamiento se mide caja por caja, no por el scroll de la página.** El
  `body` es `overflow-hidden`: ahí `scrollWidth` nunca delata nada.

**Qué comprueba `e2e/layout.spec.ts`**, revisado en el SLICE 10. Va en dos
proyectos, `escritorio` (Desktop Chrome) y `movil` (Pixel 5); lo que solo
tiene sentido en uno se omite en el otro.

- **Ningún error de consola.** Un fixture automático hace fallar cada test si
  la consola ha dado algún error o ha saltado un `pageerror`: un 404 de glyphs
  o de una tesela no revienta nada, pero deja el mapa sin etiqueta o con
  huecos.
- **Nada se desborda**: el mapa, la tarjeta, el raíl y la atribución quedan
  dentro de la ventana, y la pista de la timeline no se desplaza en vertical.
- **Nada se pisa.** La atribución no se cruza con ninguna placa (tarjeta o
  ficha, raíl, título, barra o columna de iconos, hoja y leyenda) al arrancar,
  con la hoja a media altura, en la vista general, en Positron y en las
  capturas de referencia. En escritorio, la tarjeta y el raíl no se tocan, y
  título, barra, tarjeta, raíl, atribución y leyenda no se pisan entre sí a
  1024×768, 800×800 y 1440×900, también en la vista general; la placa del
  título mide los 106 px de `layout.ts`.
- **Un único botón «Siguiente»** en toda la página; en los extremos, «Inicio
  del viaje» y «Fin del viaje» desactivados sin perder el foco.
- **Las tres familias** están en `document.fonts`, y Newsreader tiene su eje
  `opsz`: el mismo texto mide más de 20 px distinto a 6 que a 72.
- **La timeline**: `aria-valuenow` y `aria-valuetext` del `slider`, el nombre
  visible en escritorio, ningún botón dentro del `slider`, y el capítulo
  siguiente que se abre solo al llegar a él.
- **La tarjeta** en Þingvellir: figura con su pie, contador, pantalla
  completa, título, coordenadas, llegada y vecinas; en escritorio, las seis
  miniaturas, que cambian la foto sin tocar la URL ni el historial y
  conservan el foco al cambiar de parada; en móvil, sin miniaturas. Cada
  parada se lee desde arriba.
- **La vista general**: `aria-pressed`, la ficha y la leyenda en su sitio, la
  tarjeta oculta, y la salida con la ficha (con el foco en el título), con
  «Siguiente» o la flecha y con «Parada actual».
- **El tipo de mapa**: empieza en satélite, cambia a Positron con su
  atribución y sin la de Esri, el mapa se pinta, se navega después del cambio
  y se vuelve.
- **La hoja de móvil**: empieza recogida, el asa con `aria-expanded` y
  `aria-controls`, se despliega y se recoge tocando y arrastrando (con ratón y
  con un arrastre táctil de verdad por CDP), un arrastre corto no la mueve, y
  desplegarla en la vista general sale de ella.
- **La galería**: se abre desde la foto, con su `h1`, «Foto 1 de 6» en una
  región viva y el foco en «Volver al mapa»; las flechas pasan fotos sin dar
  la vuelta ni tocar la URL o el historial; detrás solo queda el canvas del
  mapa, con el título y la atribución del mapa grande ocultos; Esc la cierra con un solo `close` y ningún `cancel`,
  el foco vuelve al botón de pantalla completa y las flechas vuelven a
  cambiar de parada. En móvil, la miniatura activa siempre a la vista, y un
  móvil apaisado (844×390) usa la disposición de móvil.
- **El minimapa**: cinco veces abrir y cerrar. En escritorio hay dos `canvas`
  con la galería abierta (con la atribución de Esri dentro del diálogo, o la
  de CARTO y OpenStreetMap en Positron) y uno al cerrar; en móvil, nunca más
  de uno.
- **Capturas** en `e2e/screenshots`: las de siempre (`01-inicial`…
  `08-tarjeta`, `07-estrecho-*`) y las de referencia, `ref-thingvellir`,
  `ref-gullfoss`, `ref-kerid`, `ref-kerid-media` (móvil),
  `ref-vista-general-positron` y `ref-galeria`, a 1440×900 y 390×844, el
  tamaño de las referencias del diseño, para compararlas a ojo con ellas
  (`test-results/rediseno-referencia/`, que git ignora).

**Lo que encontró la revisión de capturas del SLICE 7.** El cursor de la
timeline dibujaba su tirador justo encima de la marca de la parada activa, y
las dos se solapaban como un muñeco de nieve. En el raíl de Basalto ya no hay
tirador aparte: la marca de la parada actual, mayor que las demás, hace de
cursor.

### 3.8 El tipo de mapa es otro trozo del estado central

- **`basemapId` vive en el store**, como el índice de parada. El selector solo
  dispara `setBasemap`; el mapa es quien reacciona (§3). Repetir el basemap
  activo no avisa a los suscriptores, igual que `goToStop` con el índice ya
  puesto (§3.3): recargaría el style entero para nada.
- **Cambiar de basemap es `setStyle` con `diff: false`.** Con el diff por
  defecto MapLibre intenta parchear el style anterior: no dispara `style.load`
  y deja las capas del viaje colgando de sources que ya no existen.
- **Las capas del viaje se añaden en `style.load`, no en `load`.** `style.load`
  salta con el primer style y con cada uno posterior, así que el mismo código
  sirve para montar el mapa y para reponerlo tras el cambio. Lee el índice
  activo del store en ese momento: el style tarda en descargarse y mientras
  tanto se puede haber navegado.
- **Los listeners de las capas se registran una sola vez**, fuera de ese
  manejador. Van por id de capa, no por instancia, así que sobreviven al cambio
  de style; registrarlos dentro los iría duplicando.
- **Cambiar de basemap no mueve la cámara.** Al terminar el `style.load` se
  vuelven a aplicar los filtros de la parada activa, pero el encuadre es el
  mismo que antes, así que el efecto de la cámara (§3.4) no vuela: se respeta
  lo que el usuario haya desplazado o acercado.
- **El satélite son teselas raster de Esri**, sin token, con la capa de
  referencia encima para los topónimos y las fronteras, que la foto sola no
  trae. Al ser raster no necesita sprite, y la atribución de Esri va en cada
  source: es su condición de uso, igual que la de CARTO (§2.3). Ojo al orden
  `{z}/{y}/{x}` de la URL, que es el de ArcGIS y no el habitual.
- **El style del satélite trae glyphs**, que hacen falta para la etiqueta de la
  parada actual (§3.4): `GLYPHS_URL` es el servidor de Carto sin el segmento
  de versión, que caduca, comprobado con la pila de `LABEL_FONT_STACK`
  (Montserrat SemiBold, Open Sans Bold, Noto Sans Regular). Positron trae los
  suyos. Por eso la etiqueta va en Montserrat y no en la letra de la
  interfaz: es lo que sirven los glyphs.
- **El satélite va oscurecido.** El diseño pone un velo de basalto al 22 %
  sobre la foto para que destaquen las placas y la ruta; se aproxima con
  `raster-brightness-max` 0,78 en la capa de imagen
  (`SATELLITE_BRIGHTNESS_MAX`), no en la de referencia, cuyos rótulos se
  quedan como están.
- **La ruta lleva el color de cada capítulo.** Los capítulos tienen un color
  propio, claro y algo apagado para leerse sobre las placas oscuras (≥7:1) y
  sobre el satélite: ámbar `#E2B35C` (Círculo Dorado), glaciar `#8EC9D6` (Costa
  Sur), violeta `#B7A3E8` (Glaciares del sureste), musgo `#9DC88D` (Este y
  norte), coral `#E8907A` (Oeste y Snæfellsnes) y brezo `#DE9CC4` (Reikiavik y
  despedida). Cada tramo
  se pinta en el del capítulo de la parada a la que llega (`legsCollection`),
  igual que las paradas visitadas, el halo y la parada actual. Lo pendiente
  no lleva color de capítulo: es un neutro punteado.
- **Cada basemap trae su paleta** (`MapPalette`, en `src/lib/basemap.ts`):
  - **Satélite**: casing oscuro, pendiente blanquecina punteada (el casing la
    separa de las fronteras blancas de la capa de referencia), recorrido en el
    color del capítulo tal cual, paradas pendientes oscuras con borde claro y
    etiqueta blanca con halo oscuro.
  - **Positron**: casing blanco, pendiente `#5B6B71`, paradas pendientes
    blancas y etiqueta oscura con halo blanco. El color del capítulo se
    oscurece hasta 3:1 de contraste con el blanco (`darkenForContrast`, en
    `src/lib/color.ts`): `#E2B35C` → `#C28A23` y `#8EC9D6` → `#42A0B5`. Los
    colores tal cual no se distinguen sobre el gris claro.
  - **Los datos no dependen del basemap.** Los features llevan el color del
    capítulo tal cual, y la capa lo traduce con un `match` sobre los colores
    de capítulo, que son pocos. Por eso `tripLayers` recibe la paleta y los
    colores de los capítulos.
- **El selector va en la barra del mapa** (§3.4, §3.6): en escritorio, el
  conmutador SATÉLITE / MAPA en mono, un grupo «Tipo de mapa» con
  `aria-pressed`; en móvil, un botón de icono que cambia al otro
  (`otherBasemap`: «Cambiar a mapa» / «Cambiar a satélite»). El satélite va
  primero, como en el diseño.

### 3.9 El sitio cuelga de `/TripMap/`, también en local

Decisiones del despliegue en GitHub Pages.

- **`base` está puesta siempre, no solo en el build de CI.** Pages sirve el
  sitio en `https://unaibermudez.github.io/TripMap/`, así que el build necesita
  ese prefijo. Ponerlo solo en CI dejaría el único entorno que se parece a
  producción sin verificar nunca: el desarrollo y los tests seguirían en la raíz
  y un enlace roto solo aparecería una vez publicado. El precio es que
  `npm run dev` sirve en `/TripMap/` y que Playwright navega con rutas
  relativas.
- **Las rutas de las fotos pasan por `withBase`.** Astro reescribe las rutas que
  ve, pero las de las fotos las escribe el autor a mano en los datos (§4) y no
  pasan por él. Sin el prefijo, en producción darían 404 y el resto del sitio
  funcionaría, que es la peor manera de romperse.
- **CI ejecuta `typecheck`, el linter y los tests antes de construir.** Son las
  condiciones de tarea terminada del proyecto; si no pasan, no se publica.
- ~~**Playwright no va en CI.**~~ Revisado el 2026-12-14: con el rediseño
  Basalto el e2e pasó de 4 a 17 tests por dispositivo y el layout es lo que
  más se rompe. Corre en su propio workflow (`e2e.yml`) en cada PR y en cada
  push a `main`, pero **no es puerta de despliegue**: descarga el basemap de
  un CDN en cada pasada y un fallo de red no debe dejar el sitio sin publicar.
- **Linter: Biome, solo `lint` y con las reglas recomendadas** (2026-12-14). El
  formateador está apagado para no reescribir el repo entero. Donde una regla
  choca con una decisión deliberada (claves por posición para conservar el
  foco, `div role="group"` en vez de `fieldset`), se silencia en esa línea con
  `biome-ignore` y el motivo, no en la configuración.

### 3.10 La galería es un `<dialog>` nativo que sigue al store

Decisiones del SLICE 10.

- **Un `<dialog>` nativo en modal**, «Fotos de <parada>», montado en `App`
  (sigue habiendo una sola isla). Un único efecto hace de puente con el DOM,
  como en `MapView`: `showModal()` cuando `isGalleryOpen` pasa a `true` y
  `close()` cuando pasa a `false`. El modal deja inerte el resto de la página,
  el foco entra por «Volver al mapa» y, al cerrar, el navegador lo devuelve al
  botón de pantalla completa.
- **El contenido solo existe con la galería abierta.** Las fotos no se
  descargan hasta entonces, y el minimapa se crea y se quita con ella.
- **Esc tiene un solo camino.** Lo atiende el listener de teclado de `App`
  (§3.5), que llama a `closeGallery` y cancela la tecla. Con la tecla
  cancelada el navegador no pide cerrar el diálogo, así que no llega `cancel`
  y el diálogo se cierra una sola vez, desde el store. Para lo que sí llegue
  (el gesto de atrás de Android), `cancel` se cancela y despacha
  `closeGallery`, y `close` pone el store al día si el navegador no dejó
  cancelarlo. `close` llega en una tarea aparte: si para entonces la galería
  se ha vuelto a abrir, no hace nada. Las flechas tampoco las trata la
  galería: el mismo listener las pasa a `nextPhoto` y `prevPhoto`.
- **Detrás del velo solo queda el mapa.** Con la galería abierta, la raíz de la
  isla lleva `data-gallery-open` (del store) y `global.css` oculta con
  `visibility: hidden` todo menos el canvas del mapa y el diálogo: título,
  barra, tarjeta, raíl, leyenda y atribución, como en el diseño. No se
  desmontan, para que el foco pueda volver a la tarjeta al cerrar. La
  atribución del mapa grande quedaba, a la vista, debajo de las miniaturas; en
  escritorio la lleva el minimapa, del mismo basemap (abajo), y en móvil el
  fondo es opaco y el mapa no se ve, así que la condición de uso (§2.3) se
  sigue cumpliendo.
- **Escritorio** (Galeria, en el diseño): velo `rgba(8,12,14,0.9)` como
  `::backdrop`. Arriba, el capítulo en mono y en su color, el nombre en un
  `h1` de Newsreader de 28 px y «Foto 3 de 6» en una región viva
  (`aria-live="polite"`), para que se anuncie al pasar de foto; a la derecha,
  «Volver al mapa» con el aviso de Esc (`aria-keyshortcuts`). La foto, entera
  (`object-contain`, sin el `focus`, porque no se recorta), de margen a margen;
  «Foto anterior» y «Foto siguiente» de 48 px a los lados, con
  `aria-disabled` en los extremos y sin dar la vuelta, como la navegación de
  la tarjeta; el pie con la fecha de la foto, en una fila que siempre está
  para que las miniaturas no salten; y miniaturas de 96×64 con
  `aria-current`. Las medidas salen de una columna flexible: a 1440×900 la
  foto mide 1067×600, como en el diseño, y con otro alto crece o encoge la
  foto.
- **Móvil**, que el diseño no tenía: pantalla completa en columna sobre fondo
  opaco (con el velo, el relato de la hoja se leía bajo el pie); «Volver al
  mapa» como icono de 44 px; foto y pie centrados en el hueco, la foto a todo
  el ancho, con la proporción de `width` y `height` reservando su sitio
  mientras carga; y miniaturas de 72×48 que se desplazan en horizontal. Sin
  flechas laterales ni gesto de deslizar: las fotos se pasan con las
  miniaturas o el teclado.
- **Escritorio o móvil, por ancho y por alto.** La disposición de escritorio
  va con la variante `gallery-wide` (`@custom-variant` en `global.css`: desde
  768 px de ancho y 600 de alto), no con `md:`. Un móvil apaisado (844×390)
  tiene el ancho de `md:` pero no el alto, y con la disposición de escritorio
  la foto se quedaba en 160×90.
- **La miniatura activa siempre a la vista**, en la galería y en la tarjeta:
  `revealThumb` la desplaza a la vista al cambiar de foto o al montarse, en el
  siguiente frame. La galería monta sus miniaturas con el diálogo aún cerrado,
  sin caja que desplazar, y lo abre justo después.
- **El minimapa** (`GalleryMinimap`) es un segundo MapLibre, abajo a la
  derecha de la galería: 240×150, con el nombre de la parada y sus
  coordenadas debajo. Sin interacción (`interactive: false`), con el style del
  basemap activo sin la capa de referencia de Esri (`minimapStyle`: solo la
  foto, como en el diseño; la atribución sigue), centrado en la parada a un
  zoom fijo (`MINIMAP_ZOOM`, 7,6) y
  con una sola source GeoJSON y dos capas circle, el halo y el punto en el
  color del capítulo (`minimapLayers`). Nunca marcadores de DOM (§2.5).
  - **Se crea al abrir y se quita al cerrar.** Vive en el contenido de la
    galería y al desmontarse hace `map.remove()`, que suelta el contexto WebGL:
    si no, cada apertura dejaría uno. Se crea en el siguiente frame, con el
    diálogo ya abierto: un mapa creado a 0×0 se quedaba, al crecer, con la
    parada en una esquina.
  - **Solo en la disposición de escritorio.** Ocultarlo con CSS no evitaría
    crear el contexto WebGL, así que fuera de `gallery-wide` no se monta.
    `isGalleryWide` (en `layout.ts`, la misma condición que la variante) se
    lee de la ventana con `useSyncExternalStore` y `resize`: si la ventana
    cambia con la galería abierta, el minimapa aparece o se va.
  - **Lleva la atribución de su basemap**, entera y en pequeño, abajo a la
    derecha del minimapa (§2.3). El diseño no la tenía.
  - **Su canvas se llama** «Ubicación de <parada> en el mapa».

## 4. Modelo de datos

Tres entidades más `Photo`, reunidas en `Trip`. Definidas con Zod y validadas
al cargar.

### Trip

```
title, summary?, stops[], chapters[], legs[]
```

`summary`, opcional, es la frase que presenta el viaje en la portada.

`title` es el nombre del viaje («Islandia»): lo muestra la placa del título y
va en el `<title>` de la página («Islandia · TripMap»). Se escribe en
`src/data/trip.ts`, aparte de las paradas, capítulos y legs, y
`src/data/index.ts` lo junta todo antes de pasarlo por el loader.

### Stop

```
id, name, country (ISO2), coords [lng, lat], dateStart,
dateEnd (opcional), chapterId, title, body (markdown), photos[]
```

`country` no se usa en ninguna parte de la v1; se guarda como dato y se valida
como dos letras mayúsculas.

### Photo

```
src, caption (opcional), date (opcional), width, height, focus (opcional)
```

`width` y `height` son obligatorios para reservar espacio y evitar layout
shift. Sin pipeline de imágenes (fuera del alcance de la v1) hay que
escribirlos a mano.

`focus` es qué parte de la foto se ve cuando se recorta: un
`object-position` en porcentajes, horizontal y vertical, de 0 a 100
(`"50% 62%"`). Lo usan la foto de la tarjeta, las miniaturas y la ficha de la
vista general; la galería enseña la foto entera y no lo necesita. Sin él, la
foto va centrada.

### Leg

```
fromStopId, toStopId,
mode ("bus" | "train" | "car" | "boat" | "plane" | "foot"),
via (array de coordenadas, por defecto vacío)
```

### Chapter

```
id, title, subtitle (opcional), dateStart, dateEnd, color
```

`color` es un hex de 6 dígitos. Es el color de la ruta, las paradas y los
textos del capítulo; en Positron el mapa lo oscurece para que contraste
(§3.8).

### Qué valida el loader

Además de los esquemas de cada entidad:

- Ids únicos en stops, chapters y legs.
- El `chapterId` de cada stop existe.
- Todo chapter tiene al menos un stop.
- Las paradas de un mismo capítulo son **contiguas** en el array: un capítulo
  no puede abrirse, cerrarse y volver a abrirse, porque la timeline lo
  representa como una banda continua.
- La cadena de legs es coherente con el orden de las paradas (§2.7).
- `dateStart <= dateEnd` donde ambas existan.

**No valida** que las fechas de las paradas caigan dentro del rango de fechas
de su capítulo. Las fechas de capítulo son editoriales y las de las paradas
factuales; forzar que encajen estorbaría al introducir contenido real sin
detectar ningún error de verdad.

## 5. Reglas de código

- TypeScript estricto. **Prohibido `any`.**
- Toda la lógica pura vive en `src/lib`, es testeable sin DOM y tiene tests con
  Vitest: cálculo de geometría de ruta, ruta parcial, índices, agrupación por
  capítulos, formateo de fechas.
- Los componentes React **solo** renderizan y disparan acciones del store.
- Componentes pequeños y con una responsabilidad clara.
- Nada de librerías de timeline de terceros. La timeline la construimos
  nosotros.
- Nada de abstracciones especulativas. Si algo se usa una sola vez, no se
  generaliza.
- Comentarios solo donde el porqué no sea evidente. Nada de comentarios que
  repitan lo que hace la línea siguiente.

## 6. Configuración del toolchain

Decisiones tomadas en el SLICE 0.

- **Scaffold manual** en vez de `create-astro`: el asistente interactivo no
  puede ejecutarse sin stdin en este entorno.
- **Tailwind v4 vía `@tailwindcss/vite`**, no `@astrojs/tailwind`, que está
  deprecada.
- **Submódulos sueltos de Turf** (`@turf/bezier-spline`, `@turf/bbox`,
  `@turf/helpers`) en vez del bundle `@turf/turf`, que arrastra todo el
  paquete.
- **`noUncheckedIndexedAccess` activado**, además de `astro/tsconfigs/strict`.
  El proyecto vive de indexar arrays por `currentStopIndex`.
- **TypeScript fijado en 6.x.** `astro check` no funciona con TypeScript 7: el
  compilador nativo todavía no expone la API programática de la que depende
  (ver [withastro/roadmap#1321](https://github.com/withastro/roadmap/discussions/1321)).
  No subir a 7 hasta que Astro lo soporte.
- **Alias `@/*` → `./src/*`**, sin `baseUrl`, que está deprecado desde TS 6.
- **Vitest en entorno `node` por defecto.** Los tests que necesiten DOM lo
  piden por fichero con `// @vitest-environment jsdom`. `environmentMatchGlobs`
  se eliminó en Vitest 4.
- **El repositorio se inicializó al final**, con el historial partido por
  slices en vez de un único commit inicial.
- **La URL del worker de MapLibre se le pasa a mano** con `setWorkerUrl` y un
  import `maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url`. MapLibre 6 la
  resuelve con `new URL('./maplibre-gl-worker.mjs', import.meta.url)`, que una
  vez empaquetado apunta al directorio del bundle (`.vite/deps` en desarrollo,
  `_astro` en el build), donde ese fichero no está. Sin worker no se procesa
  ningún tile y **el mapa sale en blanco sin ningún error en consola**, solo un
  404. Con `?worker&url` lo empaqueta Vite y la URL es correcta en los dos
  modos.

Decisiones del SLICE 10:

- **Las fuentes van con el Fonts API de Astro**, sin dependencias nuevas:
  `fonts` en `astro.config.mjs` con el proveedor de Google y un `<Font>` por
  familia en `src/pages/index.astro`. El build descarga los woff2 y los sirve
  desde el propio sitio, bajo `base` (`/TripMap/_astro/fonts/`), así que el
  navegador no hace ninguna petición a Google. Se precargan Schibsted 400 y
  Newsreader.
  - **Newsreader 500**, para los títulos, **con su eje de tamaño óptico**
    (`opsz` 6..72, con `options.experimental.variableAxis`): el navegador lo
    ajusta al cuerpo de cada título. Sin él Google sirve un único tamaño y los
    títulos salen un 2 % más anchos y cortan las líneas en otro sitio que el
    diseño.
  - **Schibsted Grotesk** 400 a 700, para la interfaz y el texto.
  - **IBM Plex Mono** 400 y 500, para los datos: fechas, coordenadas,
    contadores y rótulos.
- **Los tokens del diseño están en `src/styles/global.css`**, en `@theme`:
  las tres familias (`font-sans`, `font-serif`, `font-mono`), los colores
  (`basalt` `#0C1215`, `plate` `#10171B`, `hairline`, `title`, `ui`, `body`,
  `secondary`, `secondary-strong` y `muted`) y el breakpoint `wide` (1140 px,
  el `WIDE_MIN_WIDTH` de `layout.ts`). Además, la variante `gallery-wide`
  (§3.10).
- **Utilidad `plate`**: la superficie de todos los controles sobre el mapa,
  fondo basalto translúcido, línea de 1 px y radio de 3 px. La opacidad viene
  de `--plate-alpha`, que sube un poco en la vista general. `thin-scroll` da
  las barras de desplazamiento finas de la tarjeta y la hoja.
- **El anillo de foco global va en `@layer base`**: 2 px de `title` separados
  2 px. Fuera de capa ganaba a todas las utilidades y ningún componente podía
  moverlo, como hacen las miniaturas o la navegación de la tarjeta.

## 7. Plan de slices

Un slice por vez. Al terminar cada uno: ejecutar typecheck y tests, resumir y
**parar**. No se empieza el siguiente hasta que el autor lo diga. No se hacen
commits salvo petición expresa.

Cada slice se describe como se hizo en su momento. El SLICE 10 rehízo la
interfaz de los slices 4 a 6 y 8, y retiró la ruta completa y la ruta parcial
como `LineString` únicas del SLICE 2: ahora hay una línea por tramo y lo
recorrido se separa con filtros (§3.4).

- **SLICE 0 — Preparación.** Scaffold, dependencias, `docs/SPEC.md`,
  `CLAUDE.md`, Vitest y scripts de npm. ✅
- **SLICE 1 — Datos.** Esquemas Zod en `src/lib/schema.ts`. Loader que lee
  `src/data`, valida (§4) y falla con error claro. Fixture de 8 paradas
  plausibles en 2 capítulos, con sus legs y fotos apuntando a placeholders
  locales. Tests del loader, incluyendo datos inválidos. ✅
- **SLICE 2 — Geometría.** `src/lib/route.ts`, sin React. GeoJSON LineString de
  la ruta completa, con el spline por leg de §2.6; ruta parcial hasta un
  índice; bounding box de un capítulo. Tests de las tres. ✅
- **SLICE 3 — Store.** Zustand con `currentStopIndex`, capítulo derivado y las
  acciones `next`, `prev`, `goToStop`, `goToChapter`. Sincronización
  bidireccional con `?stop=<id>` según §3.2, incluyendo el botón de atrás.
  Tests de las transiciones y de los límites. ✅
- **SLICE 4 — Mapa.** Componente de React con MapLibre. Capa de ruta completa
  en gris tenue; capa de ruta recorrida en color por encima; capa de paradas
  como GeoJSON source con el punto activo diferenciado. Click en un punto
  cambia `currentStopIndex`. Al cambiar, `flyTo` de ~1500 ms. Limpieza de
  listeners y de la instancia al desmontar. ✅
- **SLICE 5 — Timeline.** Dos niveles: banda de capítulos siempre visible, con
  las paradas del capítulo activo expandidas dentro. Escala uniforme por índice
  (§2.8). Cursor arrastrable. Click en parada o capítulo navega. Scroll
  automático. Flechas del teclado. ✅
- **SLICE 6 — Panel.** Título, fechas, cuerpo en markdown y galería de la
  parada activa. Botones anterior y siguiente. Panel lateral en escritorio,
  hoja inferior desplegable en móvil. ✅
- **SLICE 7 — Verificación visual.** Configurar Playwright. Capturas en
  escritorio y móvil, revisarlas e iterar hasta que el layout sea correcto en
  ambos: nada desbordado, timeline legible, punto activo visible. Riesgo
  conocido: WebGL en headless puede capturar el mapa en blanco. ✅
- **SLICE 8 — Tipo de mapa.** `basemapId` en el store, catálogo de basemaps en
  `src/lib/basemap.ts` con Positron y satélite, selector sobre el mapa y
  reposición de las capas del viaje al cambiar de style (§3.8). ✅
- **SLICE 9 — Repositorio y despliegue.** `git init`, README, `base` del sitio y
  workflow de GitHub Actions que publica en Pages (§3.9). ✅
- **SLICE 10 — Rediseño «Basalto».** La interfaz entera, tal como la aprobó el
  autor en el lienzo del diseño, en la rama `feat/rediseno-basalto` y en ocho
  pasos, cada uno con su validación técnica y visual. La bitácora paso a paso,
  con lo que se decidió y lo que se desvió del diseño, está en
  [rediseno-basalto.md](rediseno-basalto.md). Reescribe buena parte de §1,
  §3, §4, §6 y §8, y añade §3.10. ✅
  1. **Fundamentos**: fuentes con el Fonts API, tokens de color, título del
     viaje (`Trip.title`), colores de capítulo y formateadores (§4, §6).
  2. **Store y teclado**: vista general, foto visible y galería en el store, y
     un único listener de teclado en `App` con `keyAction` (§3, §3.3, §3.5).
  3. **Capas del mapa**: tramos en el color de su capítulo, lo pendiente
     punteado, halo y etiqueta de la parada actual, paleta por basemap y
     glyphs (§3.4, §3.8).
  4. **Raíl de la timeline**: placa de 84 px (44 en móvil), días, marcas
     decorativas dentro del único `slider` y nombre de la parada actual
     (§3.5).
  5. **Armazón y layout**: mapa a sangre, placas flotantes, medidas en
     `layout.ts`, padding de cámara, barra de encuadre, atribución abajo a la
     izquierda y hoja de móvil con asa (§3.4, §3.6).
  6. **Tarjeta, hoja y vista general**: la tarjeta flotante por piezas, el
     contenido de la hoja, la ficha y la leyenda, y `Photo.focus` (§3.6, §4).
  7. **Galería a pantalla completa** en un `<dialog>` nativo (§3.10).
  8. **Minimapa de la galería**, que se crea al abrirla y se quita al cerrarla
     (§3.10).

## 8. Fuera del alcance de la v1

- Página de administración para capturar puntos
- Contenido real
- Modo de reproducción automática
- Animaciones y transiciones más allá del `flyTo`

**Sin transiciones.** El rediseño del SLICE 10 lo mantiene: lo único que se
anima es la cámara del mapa, el vuelo a una parada y el encuadre de la vista
general, con la misma duración (§3.4). Todo lo demás cambia de golpe: la hoja
de móvil al encajar, el tramo recorrido del raíl, el cambio de tarjeta por
ficha, la galería al abrirse. No hay ninguna `transition` de CSS en la
interfaz. La excepción es de antes del rediseño: fuera del arrastre, la pista
de la timeline se desplaza en suave (`scrollTo` con `behavior: 'smooth'`)
cuando la parada activa se sale de la vista (§3.5).

El deploy estaba aquí y salió del cajón en el SLICE 9 (§3.9); el cálculo de
rutas reales por carretera, en el §9, y el pipeline de imágenes, en el §10.

## 9. Pipeline de rutas por carretera

Herramienta de autor, no parte del sitio ni del build de Astro: se ejecuta a
mano con `npm run roads` cada vez que se añaden legs por carretera nuevos.
Resuelve la parte de "ruta real por carretera" que `docs/TODO.md` tenía
anotada como idea de backend — no hace falta backend: basta con precalcular
una vez y comitear el resultado.

- **`scripts/generate-road-routes.ts`**, no una llamada en vivo desde el
  sitio desplegado. Lee `stops`/`legs` de `src/data` por ruta relativa (no
  puede usar el alias `@/`: fuera de Vite, Node no lo resuelve), pide a OSRM
  la ruta de cada leg en coche o bus que todavía no tenga entrada, y escribe
  el resultado en `src/data/generated/road-routes.json`, que sí se comitea
  (igual que las fotos procesadas en `public/photos/`).
- **OSRM público (`router.project-osrm.org`), sin registro ni clave.** El
  repo no tiene hoy ningún mecanismo de secretos (`.env`, `secrets` en el
  workflow de CI), y añadirlo solo para esto no compensaba. Su aviso de "no
  usar en producción" no aplica: nunca lo llama el sitio desplegado, solo el
  script en local. Limitación real: solo ofrece perfil de conducción, lo que
  fija la decisión de tren/barco → arco en vez de ruta real (§2.9).
- **Incremental.** Si el leg ya tiene entrada en el JSON, no repite la
  llamada — importante para no agotar el límite de peticiones del servidor
  de demo al volver a ejecutar el script tras añadir una sola parada nueva.
- **`snapEndpoints` fuerza los extremos** a la coordenada exacta de la parada
  antes de guardar: OSRM devuelve el punto "enganchado" a la carretera más
  cercana, no el pedido. La misma función (misma lógica, duplicada a
  propósito para que el script no dependa de `src/lib`) se aplica también en
  `src/lib/route.ts` sobre el resultado ya leído, así que la garantía no
  depende de que el JSON esté bien generado.
- **Falla alto.** Si OSRM no encuentra ruta o la petición falla, el script
  para con un error que nombra el leg, sin escribir una entrada a medias ni
  caer a ningún fallback silencioso.
- **Coste conocido.** El JSON generado se importa como módulo (no se sirve
  como asset aparte), así que su contenido se empaqueta dentro del JS de la
  app: con los 7 legs de prueba de Islandia ya añade unos 760&nbsp;KB y deja
  el bundle principal por encima de 1&nbsp;MB. Aceptable con el volumen
  actual; si con el contenido real (100+ paradas) se vuelve un problema, la
  vía natural es mover el JSON a `public/` y pedirlo con `fetch` en cliente
  en vez de importarlo, a costa de que `legGeometries` deje de ser síncrona.

## 10. Pipeline de fotos

Herramienta de autor, no parte del sitio ni del build de Astro: se ejecuta a
mano cada vez que hay fotos nuevas que meter en el repo, con `npm run photos`.

- **Un script en `scripts/process-photos.ts`**, no una integración con
  `astro:assets`. Usar el sistema de imágenes de Astro habría exigido mover
  las fotos a `src/` e importarlas como módulos; así se quedan en `public/`
  igual que hoy, el esquema de `src/lib/schema.ts` no cambia, y `withBase`
  las sigue sirviendo exactamente igual (§3.9).
- **Lee de `photos-src/`** (fuera de `public/`, sin versionar) **y escribe en
  `public/photos/`, con las mismas subcarpetas.** Las fotos de cada viaje van
  en la suya (`photos-src/islandia/kerid-1.jpg` →
  `public/photos/islandia/kerid-1.webp`). La ruta se conserva tal cual, solo
  cambia la extensión: hay que nombrarlas ya con la convención
  `<id-de-parada>-<descripción>` antes de procesarlas.
- **Redimensiona al lado más largo, sin recortar ni ampliar** (`fit: 'inside'`,
  `withoutEnlargement: true` de `sharp`), corrige la orientación EXIF con
  `.rotate()` y convierte a webp.
- **Solo automatiza lo mecánico:** medir y comprimir. El `width`/`height` que
  pide el esquema se saca de la foto ya procesada y se imprime por consola
  listo para copiar; el texto narrativo (`caption`, `date`, cuerpo de la
  parada) lo sigue escribiendo el autor a mano, no tiene sentido generarlo.
- **`sharp` va como dependencia explícita** aunque Astro ya lo trae de forma
  transitiva para su propio sistema de imágenes: depender de ese hoisting
  habría sido frágil ante un cambio de versión de Astro.
