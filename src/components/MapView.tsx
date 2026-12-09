import type { FeatureCollection, LineString, Point } from 'geojson';
import { MapLibreMap, setWorkerUrl, type MapLayerMouseEvent } from 'maplibre-gl';
// MapLibre busca su worker con `new URL('./maplibre-gl-worker.mjs',
// import.meta.url)`. Una vez empaquetado, esa URL apunta al directorio del
// bundle, donde el fichero no está: sin worker no se procesa ningún tile y el
// mapa sale en blanco. `?worker&url` hace que Vite lo empaquete aparte y nos
// dé su URL, en desarrollo y en producción.
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import { useEffect, useMemo, useRef, useState } from 'react';
import { BasemapSwitcher } from '@/components/BasemapSwitcher';
import { MapControls } from '@/components/MapControls';
import { basemapById } from '@/lib/basemap';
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

/** Zoom al volver a la parada activa desde el plano general. */
const FOCUS_ZOOM = 9;
const OVERVIEW_PADDING = 48;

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
  // Parada a la que ya se llevó la cámara. `null` antes del primer encuadre,
  // que salta en vez de volar: no hay nada de donde venir. Al cambiar de
  // basemap el efecto vuelve a correr y, con la misma parada, no mueve la
  // cámara ni deshace lo que el usuario haya desplazado.
  const framedStopIndex = useRef<number | null>(null);
  const [isStyleReady, setStyleReady] = useState(false);

  const trip = useTripStore((state) => state.trip);
  const currentStopIndex = useTripStore((state) => state.currentStopIndex);
  const basemapId = useTripStore((state) => state.basemapId);
  // El style que tiene puesto el mapa. El constructor ya pone el primero, así
  // que la comparación evita un `setStyle` de más al montar.
  const appliedBasemapId = useRef(basemapId);

  const geometries = useMemo(() => legGeometries(trip), [trip]);
  const stops = useMemo(() => stopsCollection(trip), [trip]);
  const legs = useMemo(() => legsCollection(trip, geometries), [trip, geometries]);
  const chapterColors = useMemo(() => trip.chapters.map((chapter) => chapter.color), [trip]);

  useEffect(() => {
    const container = containerRef.current;
    if (container === null) return;

    const first = trip.stops[0];
    const map = new MapLibreMap({
      container,
      style: basemapById(tripStore.getState().basemapId).style,
      center: first?.coords ?? [0, 0],
      zoom: 4.5,
      attributionControl: { compact: false },
      // Las flechas navegan por paradas (§3). El canvas las atiende antes que
      // nadie en cuanto tiene el foco, así que aquí se desactivan.
      keyboard: false,
    });
    mapRef.current = map;
    framedStopIndex.current = null;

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

    const stop = trip.stops[currentStopIndex];
    if (stop === undefined || framedStopIndex.current === currentStopIndex) return;

    const isFirstFrame = framedStopIndex.current === null;
    framedStopIndex.current = currentStopIndex;

    // Mientras se arrastra el cursor de la timeline el vuelo no daría tiempo a
    // terminar antes del siguiente cambio (§3.3).
    if (isFirstFrame || tripStore.getState().isScrubbing) {
      map.jumpTo({ center: stop.coords });
      return;
    }

    map.flyTo({ center: stop.coords, duration: FLY_DURATION_MS });
  }, [isStyleReady, currentStopIndex, trip]);

  const focusCurrentStop = () => {
    const map = mapRef.current;
    const stop = trip.stops[currentStopIndex];
    if (map === null || stop === undefined) return;
    map.flyTo({ center: stop.coords, zoom: FOCUS_ZOOM, duration: FLY_DURATION_MS });
  };

  const showOverview = () => {
    const [west, south, east, north] = tripBounds(trip, geometries);
    mapRef.current?.fitBounds(
      [
        [west, south],
        [east, north],
      ],
      { padding: OVERVIEW_PADDING, duration: FLY_DURATION_MS },
    );
  };

  return (
    <div className="relative h-full w-full">
      <div ref={containerRef} className="h-full w-full" />
      <MapControls onFocusStop={focusCurrentStop} onShowOverview={showOverview} />
      <BasemapSwitcher />
    </div>
  );
}
