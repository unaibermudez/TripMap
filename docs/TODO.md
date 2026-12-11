# TripMap — Tareas pendientes

Backlog de mejoras fuera del plan de slices de [SPEC.md](SPEC.md), que ya se
completó. Aquí se anotan tareas futuras conforme surgen; al completarlas se
borran de la lista, no se dejan tachadas acumulándose.

## Pendientes

- **Dominio propio.** El sitio cuelga de
  `https://unaibermudez.github.io/TripMap/`. Al ser un project site de GitHub
  Pages vive en una subcarpeta (`base: '/TripMap'` en `astro.config.mjs`), y
  por eso `/TripMap` sin barra final redirige a `/TripMap/`: es un directorio
  con `index.html` dentro, y la barra hace que las rutas relativas del HTML
  resuelvan bien. Para tener una URL raíz sin esa subcarpeta ni redirección
  haría falta un dominio propio apuntando al repo (registro `CNAME`), quitar
  `base` de `astro.config.mjs` y actualizar `site` y los usos de `withBase`
  (§3.9 de la spec).

## v2: cuentas de usuario y backend

El bloque de ideas para una v2 que había aquí se sustituyó el 2026-12-11 por
el plan de desarrollo de [v2-plan.md](v2-plan.md): repo nuevo con backend,
mientras este sitio se queda estático. Lo que no entra en la v2, y por qué,
está en su sección 8.
