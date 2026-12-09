import { test as base, expect, type Page, type TestInfo } from '@playwright/test';

/**
 * Cada test falla si la consola ha dado algún error, aunque la página siga en
 * pie: un 404 de glyphs o de una tesela no revienta nada, pero deja el mapa sin
 * etiquetas o con huecos.
 */
const test = base.extend<{ consoleErrors: string[] }>({
  consoleErrors: [
    async ({ page }, use) => {
      const errors: string[] = [];
      page.on('console', (message) => {
        if (message.type() === 'error') errors.push(message.text());
      });
      // Una excepción sin capturar no siempre sale por consola.
      page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
      await use(errors);
      expect(errors, `errores de consola: ${errors.join(' | ')}`).toEqual([]);
    },
    { auto: true },
  ],
});

/**
 * Un PNG de un color plano se comprime a unos pocos cientos de bytes; el mapa
 * pintado pasa de cien mil. El umbral distingue las dos cosas sin decodificar
 * la imagen, que es justo lo que hace falta para detectar el riesgo conocido
 * del slice: WebGL sin GPU deja el canvas en blanco sin dar ningún error.
 */
const CANVAS_BLANK_BYTES = 15_000;

/** Lo que tarda el `flyTo` (§3.4) más un margen para que el mapa quede quieto. */
const FLY_SETTLE_MS = 2_000;

async function openTrip(page: Page, query = ''): Promise<void> {
  // Relativo a propósito: `/` sería la raíz del puerto, que está fuera de la
  // base del sitio (§3.9).
  await page.goto(`./${query}`);

  // La atribución la trae el style del satélite, que es el de partida (§2.3):
  // si está, el style se ha descargado y parseado, y las capas ya se han
  // añadido. Va contra un CDN, así que tarda bastante más que el resto de la
  // página.
  await expect(page.getByRole('link', { name: /Esri/i }).first()).toBeVisible({
    timeout: 30_000,
  });
  await page.waitForLoadState('networkidle');
}

/**
 * Se reintenta porque las teselas siguen llegando después del `networkidle` del
 * style: con varios tests tirando a la vez de los mismos CDN, una sola medida
 * pilla el canvas a medio pintar y falla sin que haya nada roto.
 */
async function expectMapPainted(page: Page, nombre: string): Promise<void> {
  const canvas = page.locator('canvas.maplibregl-canvas');

  await expect
    .poll(async () => (await canvas.screenshot()).byteLength, {
      message: `el canvas ${nombre} parece en blanco`,
      timeout: 30_000,
    })
    .toBeGreaterThan(CANVAS_BLANK_BYTES);
}

async function shoot(page: Page, testInfo: TestInfo, name: string): Promise<void> {
  await page.screenshot({ path: `e2e/screenshots/${testInfo.project.name}-${name}.png` });
}

/** Ningún elemento se sale de la ventana ni deja la página con scroll lateral. */
async function expectNothingOverflows(page: Page): Promise<void> {
  const viewport = page.viewportSize();
  expect(viewport).not.toBeNull();
  if (viewport === null) return;

  // El `body` es `overflow-hidden`, así que un desbordamiento no se ve como
  // scroll de la página: hay que mirar caja por caja.
  // El contenedor que desplaza la pista del slider lleva
  // `data-testid="timeline-scroller"` (ChapterTrack.tsx).
  const scroll = await page.evaluate(() => {
    const scroller = document.querySelector('[data-testid="timeline-scroller"]');
    return {
      // La pista sí se desplaza en horizontal a propósito (§3.5); en vertical
      // no, y si lo hiciera las marcas o el nombre quedarían cortados.
      timelineOverflowY:
        scroller === null ? null : scroller.scrollHeight - scroller.clientHeight,
    };
  });
  expect(scroll.timelineOverflowY).toBe(0);

  const regions = {
    mapa: page.locator('canvas.maplibregl-canvas'),
    panel: page.getByRole('complementary', { name: 'Detalle de la parada' }),
    timeline: page.getByRole('region', { name: 'Línea de tiempo del viaje' }),
    // Tiene que seguir viéndose entera: es la condición de uso del basemap
    // activo (§2.3). Que no la tape ninguna placa lo mira `expectAttributionClear`.
    atribucion: page.locator('.maplibregl-ctrl-attrib-inner'),
  };

  for (const [nombre, locator] of Object.entries(regions)) {
    const box = await locator.boundingBox();
    expect(box, `${nombre} no tiene caja`).not.toBeNull();
    if (box === null) continue;

    expect(box.width, `${nombre} sin ancho`).toBeGreaterThan(0);
    expect(box.height, `${nombre} sin alto`).toBeGreaterThan(0);
    expect(box.x, `${nombre} se sale por la izquierda`).toBeGreaterThanOrEqual(-1);
    expect(box.y, `${nombre} se sale por arriba`).toBeGreaterThanOrEqual(-1);
    expect(box.x + box.width, `${nombre} se sale por la derecha`).toBeLessThanOrEqual(
      viewport.width + 1,
    );
    expect(box.y + box.height, `${nombre} se sale por abajo`).toBeLessThanOrEqual(
      viewport.height + 1,
    );
  }
}

type Box = { x: number; y: number; width: number; height: number };

function intersects(a: Box, b: Box): boolean {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

/**
 * Las placas que flotan sobre el mapa. Las de la otra variante (escritorio o
 * móvil) están ocultas por CSS y no tienen caja, igual que la hoja en
 * escritorio, que es `display: contents`.
 */
function overlays(page: Page) {
  return {
    tarjeta: page.getByRole('complementary', { name: 'Detalle de la parada' }),
    rail: page.getByRole('region', { name: 'Línea de tiempo del viaje' }),
    titulo: page.getByRole('heading', { level: 1 }).locator('..'),
    // La barra de escritorio y la columna de iconos de móvil.
    controles: page.getByRole('button', { name: 'Todo el viaje' }).locator('..'),
    hoja: page.getByRole('button', { name: /el relato$/ }).locator('..'),
  };
}

/** La atribución no la tapa ninguna placa, en el estado que haya. */
async function expectAttributionClear(page: Page, estado: string): Promise<void> {
  const attribution = await page.locator('.maplibregl-ctrl-attrib').boundingBox();
  expect(attribution, `sin atribución (${estado})`).not.toBeNull();
  if (attribution === null) return;

  for (const [nombre, locator] of Object.entries(overlays(page))) {
    if (!(await locator.isVisible())) continue;
    const box = await locator.boundingBox();
    if (box === null || box.width === 0) continue;
    expect(
      intersects(attribution, box),
      `la atribución choca con ${nombre} (${estado})`,
    ).toBe(false);
  }
}

/** En escritorio la tarjeta y el raíl van uno al lado del otro, sin tocarse. */
async function expectCardBesideRail(page: Page): Promise<void> {
  const { tarjeta, rail } = overlays(page);
  const card = await tarjeta.boundingBox();
  const railBox = await rail.boundingBox();
  expect(card).not.toBeNull();
  expect(railBox).not.toBeNull();
  if (card === null || railBox === null) return;
  expect(intersects(card, railBox), 'la tarjeta y el raíl se tocan').toBe(false);
}

/** Ninguna pareja de placas se toca. Una sin caja (oculta) no cuenta. */
async function expectNoOverlaps(page: Page, estado: string): Promise<void> {
  const { tarjeta, rail, titulo, controles } = overlays(page);
  const named = {
    titulo,
    controles,
    tarjeta,
    rail,
    atribucion: page.locator('.maplibregl-ctrl-attrib'),
  };
  const boxes: [string, Box][] = [];
  for (const [nombre, locator] of Object.entries(named)) {
    const box = await locator.boundingBox();
    expect(box, `${nombre} sin caja (${estado})`).not.toBeNull();
    if (box !== null) boxes.push([nombre, box]);
  }
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i];
      const b = boxes[j];
      if (a === undefined || b === undefined) continue;
      expect(intersects(a[1], b[1]), `${a[0]} y ${b[0]} se tocan (${estado})`).toBe(false);
    }
  }
}

/** El cambio de basemap: conmutador en escritorio, botón de icono en móvil. */
async function chooseBasemap(page: Page, desktop: boolean, label: 'Mapa' | 'Satélite') {
  if (desktop) {
    await page.getByRole('group', { name: 'Tipo de mapa' }).getByRole('button', { name: label }).click();
  } else {
    await page.getByRole('button', { name: `Cambiar a ${label.toLowerCase()}` }).click();
  }
}

test.describe('layout del viaje', () => {
  test('el mapa se pinta y nada se desborda', async ({ page }, testInfo) => {
    await openTrip(page);

    await expectMapPainted(page, 'del mapa');

    await expectNothingOverflows(page);
    await expectAttributionClear(page, 'inicial');
    if (testInfo.project.name === 'escritorio') await expectCardBesideRail(page);
    // Solo la tarjeta o la hoja navegan a la siguiente parada.
    await expect(page.getByRole('button', { name: /Siguiente/ })).toHaveCount(1);
    await shoot(page, testInfo, '01-inicial');
  });

  test('las tres familias de letra están cargadas', async ({ page }) => {
    await openTrip(page);
    await page.evaluate(() => document.fonts.ready);

    // Los nombres son los que registra el Fonts API de Astro (astro.config.mjs).
    const loaded = await page.evaluate(() => ({
      newsreader: document.fonts.check('500 16px Newsreader'),
      schibsted: document.fonts.check('400 16px "Schibsted Grotesk"'),
      plex: document.fonts.check('400 16px "IBM Plex Mono"'),
      families: [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family),
    }));
    expect(loaded.newsreader, loaded.families.join(', ')).toBe(true);
    expect(loaded.schibsted, loaded.families.join(', ')).toBe(true);
    expect(loaded.plex, loaded.families.join(', ')).toBe(true);
  });

  test('la timeline muestra el capítulo activo y navega', async ({ page }, testInfo) => {
    await openTrip(page);

    const timeline = page.getByRole('region', { name: 'Línea de tiempo del viaje' });
    const slider = timeline.getByRole('slider', { name: 'Parada actual' });

    const desktop = testInfo.project.name === 'escritorio';

    // Las marcas son decorado: el único control de la pista es el slider (§3.5).
    await expect(slider.getByRole('button')).toHaveCount(0);

    // El slider dice qué parada es; en escritorio, además, se lee su nombre
    // bajo la pista. En móvil la pista solo lleva puntos.
    await expect(slider).toHaveAttribute('aria-valuenow', '0');
    await expect(slider).toHaveAttribute('aria-valuetext', 'Aeropuerto de Keflavík');
    if (desktop) await expect(timeline.getByText('Aeropuerto de Keflavík')).toBeVisible();

    // Cruzar al segundo capítulo: se expande solo, sin estado aparte (§3.5).
    await page.getByRole('button', { name: /Siguiente/ }).click({ clickCount: 6 });
    await expect(slider).toHaveAttribute('aria-valuenow', '6');
    await expect(slider).toHaveAttribute('aria-valuetext', 'Seljalandsfoss');
    await expect(page).toHaveURL(/\?stop=seljalandsfoss$/);
    if (desktop) await expect(timeline.getByText('Seljalandsfoss')).toBeVisible();
    await expect(slider.getByRole('button')).toHaveCount(0);
    await expect(timeline.getByRole('button', { name: 'Ir al capítulo Círculo Dorado' })).toBeVisible();

    await page.waitForTimeout(FLY_SETTLE_MS);
    await expectNothingOverflows(page);
    await shoot(page, testInfo, '02-segundo-capitulo');

    // Recorte del raíl solo: es donde se ve si los días y el nombre se leen y
    // si las marcas se distinguen entre recorridas, actual y pendientes.
    await timeline.screenshot({ path: `e2e/screenshots/${testInfo.project.name}-04-timeline.png` });
  });
});

test.describe('escritorio estrecho', () => {
  test.skip(({ isMobile }) => isMobile === true, 'solo aplica a escritorio');

  test('la barra baja bajo el título y nada se pisa', async ({ page }, testInfo) => {
    for (const size of [
      { width: 1024, height: 768 },
      { width: 800, height: 800 },
      { width: 1440, height: 900 },
    ]) {
      await page.setViewportSize(size);
      await openTrip(page);
      const estado = `${size.width}×${size.height}`;
      await expectNoOverlaps(page, estado);
      await expectNothingOverflows(page);

      // La placa del título mide lo que dice `TITLE_PLATE_HEIGHT` (layout.ts).
      const title = await overlays(page).titulo.boundingBox();
      expect(title?.height ?? 0, `alto del título (${estado})`).toBeCloseTo(106, 0);

      await page.getByRole('button', { name: 'Todo el viaje' }).click();
      await page.waitForTimeout(FLY_SETTLE_MS);
      await expectNoOverlaps(page, `${estado}, vista general`);
      if (size.width !== 1440) await shoot(page, testInfo, `07-estrecho-${size.width}`);
    }
  });
});

test.describe('tipo de mapa', () => {
  test('empieza en satélite, cambia a Positron y vuelve, sin perder las capas del viaje', async ({
    page,
  }, testInfo) => {
    // Volver a poner sources y capas sobre el style nuevo es lo que puede
    // fallar aquí (§3.8), y falla como excepción al filtrar una capa que ya no
    // existe.
    await openTrip(page);
    const desktop = testInfo.project.name === 'escritorio';
    const selector = page.getByRole('group', { name: 'Tipo de mapa' });

    // El satélite es el basemap de partida (§2.3). En móvil el botón ofrece el
    // otro.
    if (desktop) {
      await expect(selector.getByRole('button', { name: 'Satélite' })).toHaveAttribute(
        'aria-pressed',
        'true',
      );
    } else {
      await expect(page.getByRole('button', { name: 'Cambiar a mapa' })).toBeVisible();
    }

    await chooseBasemap(page, desktop, 'Mapa');

    // La atribución de OSM/CARTO es la señal de que el style de Positron ha
    // cargado, igual que la de Esri lo es para el satélite.
    await expect(page.getByRole('link', { name: /CARTO/i })).toBeVisible({ timeout: 30_000 });
    await expect(page.getByRole('link', { name: /OpenStreetMap/i })).toBeVisible();
    await expect(page.getByRole('link', { name: /Esri/i })).toHaveCount(0);
    if (desktop) {
      await expect(selector.getByRole('button', { name: 'Mapa' })).toHaveAttribute(
        'aria-pressed',
        'true',
      );
    } else {
      await expect(page.getByRole('button', { name: 'Cambiar a satélite' })).toBeVisible();
    }
    await page.waitForLoadState('networkidle');

    await expectMapPainted(page, 'de Positron');

    // Navegar después del cambio toca el filtro de la parada activa y la source
    // de la ruta recorrida: si no se hubieran vuelto a añadir, reventaría aquí.
    await page.getByRole('button', { name: /Siguiente/ }).click();
    await expect(page).toHaveURL(/\?stop=hveragerdi$/);
    await page.waitForTimeout(FLY_SETTLE_MS);

    await expectNothingOverflows(page);
    await expectAttributionClear(page, 'Positron');
    await shoot(page, testInfo, '05-positron');

    await chooseBasemap(page, desktop, 'Satélite');
    await expect(page.getByRole('link', { name: /Esri/i }).first()).toBeVisible({
      timeout: 30_000,
    });

    await page.getByRole('button', { name: /Siguiente/ }).click();
    await expect(page).toHaveURL(/\?stop=kerid$/);
  });
});

test.describe('hoja inferior en móvil', () => {
  test.skip(({ isMobile }) => isMobile !== true, 'solo aplica a la variante de móvil');

  test('empieza cerrada y al abrirse no tapa la timeline', async ({ page }, testInfo) => {
    await openTrip(page);

    const panel = page.getByRole('complementary', { name: 'Detalle de la parada' });
    const cuerpo = panel.locator('#stop-panel-content');

    // La cabecera y los botones se ven siempre; el cuerpo empieza plegado (§3.6).
    await expect(
      panel.getByRole('heading', { name: 'Aterrizamos y recogemos el coche' }),
    ).toBeVisible();
    await expect(panel.getByRole('button', { name: /Siguiente/ })).toBeVisible();
    await expect(cuerpo).toBeHidden();

    const asa = page.getByRole('button', { name: 'Desplegar el relato' });
    await expect(asa).toHaveAttribute('aria-expanded', 'false');
    await expect(asa).toHaveAttribute('aria-controls', 'stop-panel-content');

    await asa.click();
    await expect(cuerpo).toBeVisible();
    await expect(cuerpo.getByRole('img', { name: /Jeep con tienda de techo/i })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Recoger el relato' })).toHaveAttribute(
      'aria-expanded',
      'true',
    );

    await expectNothingOverflows(page);
    await expectAttributionClear(page, 'hoja a media altura');
    await shoot(page, testInfo, '03-hoja-abierta');

    await page.getByRole('button', { name: 'Recoger el relato' }).click();
    await expect(cuerpo).toBeHidden();
  });

  test('la hoja se despliega y se recoge arrastrando el asa', async ({ page }) => {
    await openTrip(page);
    const cuerpo = page.locator('#stop-panel-content');

    const drag = async (name: string, dy: number) => {
      const box = await page.getByRole('button', { name }).boundingBox();
      expect(box).not.toBeNull();
      if (box === null) return;
      const x = box.x + box.width / 2;
      const y = box.y + box.height / 2;
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x, y + dy / 2, { steps: 4 });
      await page.mouse.move(x, y + dy, { steps: 4 });
      await page.mouse.up();
    };

    // Un arrastre corto no la cambia de sitio.
    await drag('Desplegar el relato', -60);
    await expect(cuerpo).toBeHidden();

    await drag('Desplegar el relato', -250);
    await expect(cuerpo).toBeVisible();

    await drag('Recoger el relato', 250);
    await expect(cuerpo).toBeHidden();
  });

  test('tras arrastrar con el dedo, el toque y el teclado siguen alternando', async ({ page }) => {
    await openTrip(page);
    const cuerpo = page.locator('#stop-panel-content');
    const box = await page.getByRole('button', { name: 'Desplegar el relato' }).boundingBox();
    expect(box).not.toBeNull();
    if (box === null) return;

    // Un arrastre táctil de verdad: con el dedo no llega `click` al soltar.
    const cdp = await page.context().newCDPSession(page);
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', dy: number) =>
      cdp.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: type === 'touchEnd' ? [] : [{ x, y: y + dy }],
      });
    await touch('touchStart', 0);
    for (const dy of [-20, -80, -160, -250]) await touch('touchMove', dy);
    await touch('touchEnd', -250);
    await expect(cuerpo).toBeVisible();

    await page.getByRole('button', { name: 'Recoger el relato' }).tap();
    await expect(cuerpo).toBeHidden();

    await page.getByRole('button', { name: 'Desplegar el relato' }).focus();
    await page.keyboard.press('Enter');
    await expect(cuerpo).toBeVisible();
  });
});

test.describe('vista general', () => {
  test('«Todo el viaje» encuadra el viaje y Siguiente vuelve a la parada', async ({
    page,
  }, testInfo) => {
    await openTrip(page);
    const desktop = testInfo.project.name === 'escritorio';
    const todo = page.getByRole('button', { name: 'Todo el viaje' });
    const parada = page.getByRole('button', { name: 'Parada actual', exact: true });

    await expect(todo).toHaveAttribute('aria-pressed', 'false');
    await expect(parada).toHaveAttribute('aria-pressed', 'true');

    await todo.click();
    await expect(todo).toHaveAttribute('aria-pressed', 'true');
    await expect(parada).toHaveAttribute('aria-pressed', 'false');
    await page.waitForTimeout(FLY_SETTLE_MS);
    await expectNothingOverflows(page);
    await expectAttributionClear(page, 'vista general');

    await chooseBasemap(page, desktop, 'Mapa');
    await expect(page.getByRole('link', { name: /CARTO/i })).toBeVisible({ timeout: 30_000 });
    await page.waitForLoadState('networkidle');
    await expectMapPainted(page, 'de la vista general');
    await expectAttributionClear(page, 'vista general en Positron');
    await shoot(page, testInfo, '06-vista-general');

    await page.getByRole('button', { name: /Siguiente/ }).click();
    await expect(page).toHaveURL(/\?stop=hveragerdi$/);
    await expect(todo).toHaveAttribute('aria-pressed', 'false');

    // «Parada actual» también sale de la vista general.
    await todo.click();
    await expect(todo).toHaveAttribute('aria-pressed', 'true');
    await parada.click();
    await expect(todo).toHaveAttribute('aria-pressed', 'false');
  });
});

/**
 * Capturas al tamaño de las referencias del diseño (1440×900 y 390×844), para
 * compararlas a ojo con `test-results/rediseno-referencia`.
 */
test.describe('capturas de referencia', () => {
  test('paradas y vista general al tamaño del diseño', async ({ page }, testInfo) => {
    const desktop = testInfo.project.name === 'escritorio';
    await page.setViewportSize(desktop ? { width: 1440, height: 900 } : { width: 390, height: 844 });

    for (const stop of ['thingvellir', 'gullfoss', 'kerid']) {
      await openTrip(page, `?stop=${stop}`);
      await expectMapPainted(page, stop);
      await expectAttributionClear(page, stop);
      await shoot(page, testInfo, `ref-${stop}`);
    }

    // Kerið sigue abierta: la hoja a media altura en móvil.
    if (!desktop) {
      await page.getByRole('button', { name: 'Desplegar el relato' }).click();
      await page.waitForTimeout(500);
      await expectAttributionClear(page, 'kerid, hoja a media altura');
      await shoot(page, testInfo, 'ref-kerid-media');
    }

    await page.getByRole('button', { name: 'Todo el viaje' }).click();
    await chooseBasemap(page, desktop, 'Mapa');
    await expect(page.getByRole('link', { name: /CARTO/i })).toBeVisible({ timeout: 30_000 });
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(FLY_SETTLE_MS);
    await expectMapPainted(page, 'de la vista general');
    await expectAttributionClear(page, 'vista general');
    await shoot(page, testInfo, 'ref-vista-general-positron');
  });
});
