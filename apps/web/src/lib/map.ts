/**
 * Map stack: MapLibre GL + OpenFreeMap.
 *
 * The site only needs a basemap, markers and `fitBounds` — no Places, geocoding or
 * Street View. Google Maps required a billing account per project, and when billing
 * lapsed every map died with "This page didn't load Google Maps correctly".
 * OpenFreeMap serves OpenStreetMap vector tiles for free: no API key, no request
 * limits, commercial use allowed. Attribution is rendered by MapLibre itself
 * ("© OpenMapTiles · © OpenStreetMap"), which the OSM licence requires.
 *
 * Set NEXT_PUBLIC_MAP_STYLE_URL to switch providers (MapTiler, Protomaps, self-hosted
 * PMTiles) without touching the components.
 */
export const DEFAULT_MAP_STYLE_URL =
  'https://tiles.openfreemap.org/styles/positron';

export function getMapStyleUrl(): string {
  const configured = process.env.NEXT_PUBLIC_MAP_STYLE_URL?.trim();
  return configured || DEFAULT_MAP_STYLE_URL;
}

export const THAILAND_CENTER = { lat: 13.2, lng: 100.5 } as const;
export const DEFAULT_MAP_ZOOM = 6;

export type MapLibreModule = typeof import('maplibre-gl');

let loadPromise: Promise<MapLibreModule> | null = null;

/**
 * Client-only lazy load.
 *
 * MapLibre v6 is ESM-only and ships its web worker as a separate file: under a
 * bundler the worker URL cannot be inferred, so `setWorkerUrl` is mandatory —
 * without it the map object is created but no tiles ever render, which surfaced as
 * our "map unavailable" placeholder. The `new URL(..., import.meta.url)` form lets
 * Next emit the worker as a hashed asset (documented pattern for webpack and
 * Turbopack in the v5→v6 migration guide).
 */
export function loadMapLibre(): Promise<MapLibreModule> {
  if (!loadPromise) {
    loadPromise = import('maplibre-gl').then((maplibre) => {
      maplibre.setWorkerUrl(
        new URL(
          'maplibre-gl/dist/maplibre-gl-worker.mjs',
          import.meta.url,
        ).toString(),
      );
      return maplibre;
    });
  }
  return loadPromise;
}

/**
 * v6 dropped WebGL1: on a device without WebGL2 the `Map` constructor throws
 * `GPUInitializationError`. Checking first turns a blank box into a clear message.
 */
export function supportsWebGl2(): boolean {
  if (typeof document === 'undefined') {
    return false;
  }
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2'));
  } catch {
    return false;
  }
}

/** Short, human-readable reason for the placeholder ("WebGL2 is not available"). */
export function describeMapError(error: unknown): string {
  if (error instanceof Error && error.message) {
    return error.message.slice(0, 140);
  }
  return 'The map could not be loaded';
}

export interface MapMarkerOptions {
  label: string;
  selected?: boolean;
  large?: boolean;
}

/**
 * DOM marker instead of MapLibre's default pin: the previous Google markers were
 * small coloured circles, and keeping the look also keeps the CSS in `globals.css`.
 */
export function createMapMarkerElement({
  label,
  selected = false,
  large = false,
}: MapMarkerOptions): HTMLButtonElement {
  const element = document.createElement('button');
  element.type = 'button';
  element.className = [
    'map-marker',
    large ? 'map-marker--large' : '',
    selected ? 'map-marker--selected' : '',
  ]
    .filter(Boolean)
    .join(' ');
  element.setAttribute('aria-label', label);
  element.title = label;
  return element;
}
