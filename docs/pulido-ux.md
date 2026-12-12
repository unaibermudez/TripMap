# Pulido de UI y UX de la v1

Rama `ux/pulido`, diciembre de 2026. Las maquetas aprobadas están en el
artefacto «TripMap v1, maquetas de UX». El plan, en el paso 6.2 de
`tripmap/NEXT_STEPS` del brain.

## Objetivo

Que la app se entienda sin explicación, que cada pantalla tenga una acción
principal clara y que en todo momento se sepa dónde mirar.

## Lo hecho, por commit

1. **Fallos de pulido.** Nombres enteros en el raíl, la foto cambia a la vez
   que su pie, la galería no se pisa con el minimapa, sin flechas con una sola
   foto, y la capa de rótulos de Esri al 55 %.
2. **Portada** (`TripIntro`). Sin `?stop=` la app abre la vista general con
   el resumen del viaje y «Empezar el viaje». El estado vive en el store
   (`hasIntro`, `isIntro`, `startTrip`, `showIntro`) y la URL lo refleja
   (§3.2). La leyenda de capítulos pasa a ser navegable.
3. **Acción principal y orientación.** «Siguiente parada» rellena en el color
   del capítulo, barra de progreso, «Cap. N de 6», cabecera de capítulo en su
   primera parada (`ChapterStart`) y cierre del viaje (`TripEnd`).
4. **Mapa que se explica.** Tooltip de parada al pasar el ratón
   (`StopTooltip`), anillo en la siguiente parada (capa `trip-stop-next`),
   paradas pendientes al 80 % y nombre de la parada bajo el ratón en el raíl.
5. **Móvil y pistas.** Miniatura en la hoja recogida (`SheetPeek`), pista de
   deslizar en el asa y pista de las flechas en escritorio (`KeysHint`). Las
   pistas vistas van al store (`seenHints`) y `tripStore.ts` las guarda en
   `localStorage`.
6. **Jerarquía.** Capítulos pendientes del raíl al 70 % y atribución más
   discreta, sin dejar de leerse entera.

## Decisiones tomadas aquí

- La pista de deslizar va en el asa, en lugar de la barrita, y no en una fila
  propia: así la hoja recogida no crece y el mapa no pierde alto.
- La cabecera de capítulo enseña su subtítulo solo con 860 px de alto o más.
  En una ventana de 720 px empujaba el título de la parada fuera de la tarjeta.
- El botón principal de la última parada es el mismo elemento que «Siguiente»:
  así no pierde el foco al llegar con el teclado.
- Los círculos de MapLibre no admiten trazo discontinuo: el anillo de la
  siguiente parada es continuo y fino, con menos opacidad que el halo.

## Pendiente

- La banda negra durante el vuelo de cámara (fallo 3 del diagnóstico) no se ha
  reproducido.
- A 1280 px los capítulos colapsados del raíl siguen cortando el nombre en dos
  líneas («Glaciares del…»). A 1440 px caben.
