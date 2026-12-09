import type { FeatureCollection, LineString, Point } from 'geojson';
import {
  AttributionControl,
  LngLatBounds,
  MapLibreMap,
  setWorkerUrl,
  type MapLayerMouseEvent,
} from 'maplibre-gl';
// MapLibre busca su worker con `new URL('./maplibre-gl-worker.mjs',
// import.meta.url)`. Una vez empaquetado, esa URL apunta al directorio del
// bundle, donde el fichero no está: sin worker no se procesa ningún tile y el
// mapa sale en blanco. `?worker&url` hace que Vite lo empaquete aparte y nos
// dé su URL, en desarrollo y en producción.
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import { useEffect, useMemo, useRef, useState } from 'react';
import { MapControls } from '@/components/MapControls';
import { basemapById } from '@/lib/basemap';
import {
  cameraPadding,
  focusZoom,
  growPadding,
  overviewMargin,
  overviewMaxZoom,
  paddingDelta,
  samePadding,
  type Padding,
  type Size,
} from '@/lib/layout';
import {
  legsCollection,
  stopIndexOf,
  stopsCollection,
  type LegProperties,
  type StopProperties,
} from '@/lib/mapData';
import {
  filtersFor,
  SOURCE_LEGS,
  SOURCE_STOPS,
  STOP_LAYER_IDS,
  tripLayers,
} from '@/lib/mapLayers';
import { legGeometries, tripBounds } from '@/lib/route';
import { tripStore, useTripStore } from '@/lib/tripStore';

const FLY_DURATION_MS = 1500;

/** Destino de un vuelo a una parada en curso, para retomarlo si cambia el padding. */
interface Flight {
  center: [number, number];
  zoom: number;
}

/**
 * Encuadra el viaje entero con `padding` libre alrededor, sin acercarse más que
 * `overviewMaxZoom` (un viaje corto no debe quedar más cerca que una parada).
 * `fitBounds` suma su padding al de la cámara: se le pasa la diferencia.
 */
function fitTrip(
  map: MapLibreMap,
  bounds: LngLatBounds,
  padding: Padding,
  width: number,
  animate: boolean,
): void {
  map.fitBounds(bounds, {
    padding: paddingDelta(growPadding(padding, overviewMargin(width)), map.getPadding()),
    maxZoom: overviewMaxZoom(width),
    ...(animate ? { duration: FLY_DURATION_MS } : { animate: false }),
  });
}

/** Lo último que se encuadró: de ahí sale si la cámara tiene que moverse. */
interface Framing {
  stopIndex: number;
  isOverview: boolean;
  padding: Padding;
}

interface TripData {
  legs: FeatureCollection<LineString, LegProperties>;
  stops: FeatureCollection<Point, StopProperties>;
  chapterColors: string[];
}

/**
 * Pone la ruta y las paradas sobre el style que haya cargado. Se llama en cada
 * `style.load`, también después de cambiar de basemap: el style nuevo llega sin
 * nada de esto (§3.8). El estado que necesita lo lee del store en el momento,
 * que es el único que puede haber cambiado mientras el style se descargaba.
 */
function addTripLayers(map: MapLibreMap, { legs, stops, chapterColors }: TripData): void {
  const { currentStopIndex, basemapId } = tripStore.getState();

  map.addSource(SOURCE_LEGS, { type: 'geojson', data: legs });
  map.addSource(SOURCE_STOPS, { type: 'geojson', data: stops });
  for (const layer of tripLayers(basemapById(basemapId).palette, chapterColors, currentStopIndex)) {
    map.addLayer(layer);
  }
}

setWorkerUrl(workerUrl);

export function MapView() {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  // El último encuadre. `null` antes del primero, que salta en vez de volar: no
  // hay nada de donde venir. Al cambiar de basemap el efecto vuelve a correr y,
  // con el mismo encuadre, no mueve la cámara ni deshace lo que el usuario haya
  // desplazado.
  const framing = useRef<Framing | null>(null);
  // El vuelo a una parada que está en marcha. Cambiar el padding con `jumpTo` lo
  // cortaría a medias; en su lugar se retoma hacia el mismo sitio.
  const flight = useRef<Flight | null>(null);
  const [isStyleReady, setStyleReady] = useState(false);
  // Tamaño del contenedor del mapa: decide si la interfaz es la de móvil y
  // cuánto tapan las placas (`cameraPadding`).
  const [size, setSize] = useState<Size | null>(null);

  const trip = useTripStore((state) => state.trip);
  const currentStopIndex = useTripStore((state) => state.currentStopIndex);
  const basemapId = useTripStore((state) => state.basemapId);
  const isOverview = useTripStore((state) => state.isOverview);
  const isPanelOpen = useTripStore((state) => state.isPanelOpen);
  // El style que tiene puesto el mapa. El constructor ya pone el primero, así
  // que la comparación evita un `setStyle` de más al montar.
  const appliedBasemapId = useRef(basemapId);

  const geometries = useMemo(() => legGeometries(trip), [trip]);
  const stops = useMemo(() => stopsCollection(trip), [trip]);
  const legs = useMemo(() => legsCollection(trip, geometries), [trip, geometries]);
  const chapterColors = useMemo(() => trip.chapters.map((chapter) => chapter.color), [trip]);
  const bounds = useMemo(() => {
    const [west, south, east, north] = tripBounds(trip, geometries);
    return new LngLatBounds([west, south], [east, north]);
  }, [trip, geometries]);

  useEffect(() => {
    const container = containerRef.current;
    if (container === null) return;

    const first = trip.stops[0];
    const map = new MapLibreMap({
      container,
      style: basemapById(tripStore.getState().basemapId).style,
      center: first?.coords ?? [0, 0],
      zoom: 4.5,
      // Abajo a la izquierda, sobre el raíl o la hoja: lo coloca el CSS con las
      // variables del armazón (global.css).
      attributionControl: false,
      // Las flechas navegan por paradas (§3). El canvas las atiende antes que
      // nadie en cuanto tiene el foco, así que aquí se desactivan.
      keyboard: false,
    });
    map.addControl(new AttributionControl({ compact: false }), 'bottom-left');
    mapRef.current = map;
    framing.current = null;

    const measure = () => setSize({ width: container.clientWidth, height: container.clientHeight });
    measure();
    map.on('resize', measure);
    // `flyTo` para el movimiento anterior antes de empezar, y eso también
    // dispara `moveend`: el destino se apunta después de llamarlo.
    map.on('moveend', () => {
      flight.current = null;
    });

    const onStopClick = (event: MapLayerMouseEvent) => {
      const index = stopIndexOf(event.features?.[0]?.properties);
      if (index !== null) tripStore.getState().goToStop(index);
    };
    const onStopEnter = () => {
      map.getCanvas().style.cursor = 'pointer';
    };
    const onStopLeave = () => {
      map.getCanvas().style.cursor = '';
    };

    // Los listeners por capa se registran una sola vez, aunque sus capas todavía
    // no existan: van por id, así que sobreviven al cambio de style.
    const stopLayers = [...STOP_LAYER_IDS];
    map.on('click', stopLayers, onStopClick);
    map.on('mouseenter', stopLayers, onStopEnter);
    map.on('mouseleave', stopLayers, onStopLeave);

    // `style.load` salta con el primer style y con cada uno que venga después.
    map.on('style.load', () => {
      addTripLayers(map, { legs, stops, chapterColors });
      setStyleReady(true);
    });

    return () => {
      mapRef.current = null;
      setStyleReady(false);
      // `remove` se lleva por delante los listeners y el contexto WebGL.
      map.remove();
    };
  }, [trip, legs, stops, chapterColors]);

  useEffect(() => {
    const map = mapRef.current;
    if (map === null || basemapId === appliedBasemapId.current) return;
    appliedBasemapId.current = basemapId;

    // Sin `diff: false` MapLibre parchea el style anterior en vez de cargar el
    // nuevo entero: no dispara `style.load` y las capas del viaje se quedan
    // colgando de sources que ya no están.
    setStyleReady(false);
    map.setStyle(basemapById(basemapId).style, { diff: false });
  }, [basemapId]);

  useEffect(() => {
    const map = mapRef.current;
    if (map === null || !isStyleReady) return;

    // Cambiar de parada solo mueve los filtros: los datos no se tocan, así que
    // cuesta lo mismo con 10 paradas que con 1000.
    for (const [layerId, filter] of Object.entries(filtersFor(currentStopIndex))) {
      map.setFilter(layerId, filter);
    }
  }, [isStyleReady, currentStopIndex]);

  // La cámara sigue al store: la parada activa, la vista general y lo que tapan
  // las placas en cada momento.
  useEffect(() => {
    const map = mapRef.current;
    const stop = trip.stops[currentStopIndex];
    if (map === null || !isStyleReady || size === null || stop === undefined) return;

    const padding = cameraPadding(size, { isOverview, isPanelOpen });
    const previous = framing.current;
    framing.current = { stopIndex: currentStopIndex, isOverview, padding };

    const viewChanged =
      previous === null ||
      previous.stopIndex !== currentStopIndex ||
      previous.isOverview !== isOverview;
    if (!viewChanged && samePadding(previous.padding, padding)) return;

    // Lo primero salta: no hay nada de donde venir. Mientras se arrastra el
    // cursor de la timeline el vuelo no daría tiempo a terminar antes del
    // siguiente cambio (§3.3). Y si solo ha cambiado lo que tapan las placas
    // (la hoja, el tamaño), se reencuadra en el sitio.
    const animate = previous !== null && viewChanged && !tripStore.getState().isScrubbing;

    if (isOverview) {
      fitTrip(map, bounds, padding, size.width, animate || map.isMoving());
      return;
    }

    if (!viewChanged) {
      const target = flight.current;
      if (target !== null && map.isMoving()) flyToStop(map, target, padding);
      else map.jumpTo({ padding });
      return;
    }

    // Al llegar de la vista general o al arrancar se acerca a la parada; entre
    // paradas se respeta el zoom que haya puesto el usuario.
    const zoom =
      previous === null || previous.isOverview ? focusZoom(size.width) : map.getZoom();
    if (animate) flyToStop(map, { center: stop.coords, zoom }, padding);
    else map.jumpTo({ center: stop.coords, zoom, padding });
  }, [isStyleReady, size, currentStopIndex, isOverview, isPanelOpen, trip, bounds]);

  const flyToStop = (map: MapLibreMap, target: Flight, padding?: Padding) => {
    map.flyTo({ ...target, ...(padding === undefined ? {} : { padding }), duration: FLY_DURATION_MS });
    flight.current = target;
  };

  // «Parada actual» saca de la vista general; si ya se está en la parada, vuelve
  // a ella por si el usuario ha desplazado el mapa. «Todo el viaje», igual al
  // revés. El cambio de estado lo atiende el efecto de la cámara.
  const focusCurrentStop = () => {
    const state = tripStore.getState();
    if (state.isOverview) {
      state.exitOverview();
      return;
    }
    const map = mapRef.current;
    const stop = trip.stops[state.currentStopIndex];
    if (map === null || stop === undefined || size === null) return;
    flyToStop(map, { center: stop.coords, zoom: focusZoom(size.width) });
  };

  const showOverview = () => {
    const state = tripStore.getState();
    if (!state.isOverview) {
      state.showOverview();
      return;
    }
    const map = mapRef.current;
    if (map === null || size === null) return;
    const padding = cameraPadding(size, { isOverview: true, isPanelOpen: state.isPanelOpen });
    fitTrip(map, bounds, padding, size.width, true);
  };

  return (
    <div className="absolute inset-0">
      <div ref={containerRef} className="h-full w-full" />
      <MapControls onFocusStop={focusCurrentStop} onShowOverview={showOverview} />
    </div>
  );
}
