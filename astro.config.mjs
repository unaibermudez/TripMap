import { defineConfig, fontProviders } from 'astro/config';
import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';

// GitHub Pages sirve el sitio en https://unaibermudez.github.io/TripMap/, no en
// la raíz del dominio: sin `base` los assets del build apuntarían a `/` y darían
// 404 (§3.9). Se deja puesta también en local para que `dev`, `preview` y los
// tests de Playwright vean exactamente las mismas URLs que producción.
export default defineConfig({
  site: 'https://unaibermudez.github.io',
  base: '/TripMap',

  // Astro descarga las fuentes en build y las sirve desde el propio sitio, bajo
  // `base`: no hay peticiones a Google desde el navegador.
  fonts: [
    {
      provider: fontProviders.google(),
      name: 'Newsreader',
      cssVariable: '--font-newsreader',
      weights: [500],
      styles: ['normal'],
      subsets: ['latin'],
      fallbacks: ['Georgia', 'serif'],
      // Con su eje de tamaño óptico, como el diseño (`opsz` 6..72): el
      // navegador lo ajusta solo al cuerpo de cada título. Sin él Google sirve
      // un único tamaño y los títulos salen algo más anchos.
      options: { experimental: { variableAxis: { opsz: [['6', '72']] } } },
    },
    {
      provider: fontProviders.google(),
      name: 'Schibsted Grotesk',
      cssVariable: '--font-schibsted',
      weights: [400, 500, 600, 700],
      styles: ['normal'],
      subsets: ['latin'],
      fallbacks: ['system-ui', 'sans-serif'],
    },
    {
      provider: fontProviders.google(),
      name: 'IBM Plex Mono',
      cssVariable: '--font-plex-mono',
      weights: [400, 500],
      styles: ['normal'],
      subsets: ['latin'],
      fallbacks: ['ui-monospace', 'monospace'],
    },
  ],

  integrations: [react()],
  vite: {
    plugins: [tailwindcss()],
  },
});
