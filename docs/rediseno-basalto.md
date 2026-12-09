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
