'use client';

import { useEffect, useRef, useState } from 'react';
import type { Map as MapLibreMap, Marker } from 'maplibre-gl';
import { useTranslation } from '@/components/LocaleProvider';
import {
  createMapMarkerElement,
  DEFAULT_MAP_ZOOM,
  describeMapError,
  getMapStyleUrl,
  loadMapLibre,
  supportsWebGl2,
  THAILAND_CENTER,
} from '@/lib/map';
import type { LocationCatalog } from '@/lib/locations';
import { areasForRegion } from '@/lib/locations';

interface LocationSearchMapProps {
  catalog: LocationCatalog;
  regionSlug: string;
  areaSlug: string;
  onLocationChange: (next: { regionSlug: string; areaSlug: string }) => void;
}

type Bounds = { minLat: number; maxLat: number; minLng: number; maxLng: number };

export function LocationSearchMap({
  catalog,
  regionSlug,
  areaSlug,
  onLocationChange,
}: LocationSearchMapProps) {
  const { t } = useTranslation();
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const markersRef = useRef<Marker[]>([]);
  const onLocationChangeRef = useRef(onLocationChange);
  onLocationChangeRef.current = onLocationChange;
  const [mapState, setMapState] = useState<'loading' | 'ready' | 'error'>(
    'loading',
  );
  const [errorDetail, setErrorDetail] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setMapState('loading');
    setErrorDetail(null);

    if (!supportsWebGl2()) {
      setErrorDetail('WebGL2 is not available in this browser');
      setMapState('error');
      return;
    }

    void loadMapLibre()
      .then((maplibregl) => {
        if (cancelled || !containerRef.current || mapRef.current) {
          return;
        }

        const map = new maplibregl.Map({
          container: containerRef.current,
          style: getMapStyleUrl(),
          center: [THAILAND_CENTER.lng, THAILAND_CENTER.lat],
          zoom: DEFAULT_MAP_ZOOM,
          attributionControl: { compact: true },
          // Scroll wheel scrolls the page until the visitor opts in — the Google
          // `gestureHandling: 'cooperative'` behaviour this map had before.
          cooperativeGestures: true,
          dragRotate: false,
          pitchWithRotate: false,
          touchPitch: false,
          maxPitch: 0,
        });
        map.touchZoomRotate.disableRotation();
        map.on('load', () => {
          if (!cancelled) {
            setMapState('ready');
          }
        });
        // Only a failure before the first render means "map unavailable": later
        // 'error' events are individual tile requests and must not blank the map.
        map.on('error', (event: { error?: unknown }) => {
          if (cancelled || map.loaded()) {
            return;
          }
          const detail = describeMapError(event?.error);
          console.error('[map]', detail, event);
          setErrorDetail(detail);
          setMapState('error');
        });
        mapRef.current = map;
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          const detail = describeMapError(error);
          console.error('[map]', detail, error);
          setErrorDetail(detail);
          setMapState('error');
        }
      });

    return () => {
      cancelled = true;
      for (const marker of markersRef.current) {
        marker.remove();
      }
      markersRef.current = [];
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || mapState !== 'ready') {
      return;
    }

    let cancelled = false;

    void loadMapLibre().then((maplibregl) => {
      if (cancelled || mapRef.current !== map) {
        return;
      }

      for (const marker of markersRef.current) {
        marker.remove();
      }
      markersRef.current = [];

      let bounds: Bounds | null = null;
      const nextMarkers: Marker[] = [];

      const addMarker = (
        lat: number,
        lng: number,
        label: string,
        selected: boolean,
        large: boolean,
        onClick: () => void,
      ) => {
        const element = createMapMarkerElement({ label, selected, large });
        element.addEventListener('click', onClick);
        const marker = new maplibregl.Marker({ element })
          .setLngLat([lng, lat])
          .addTo(map);
        nextMarkers.push(marker);
        bounds = bounds
          ? {
              minLat: Math.min(bounds.minLat, lat),
              maxLat: Math.max(bounds.maxLat, lat),
              minLng: Math.min(bounds.minLng, lng),
              maxLng: Math.max(bounds.maxLng, lng),
            }
          : { minLat: lat, maxLat: lat, minLng: lng, maxLng: lng };
      };

      const fitBounds = (current: Bounds, padding: number, maxZoom: number) => {
        map.fitBounds(
          [
            [current.minLng, current.minLat],
            [current.maxLng, current.maxLat],
          ],
          { padding, maxZoom, duration: 0 },
        );
      };

      if (!regionSlug) {
        // Country view: only region hubs (no area clutter).
        for (const region of catalog.regions) {
          addMarker(region.lat, region.lng, region.label, false, true, () => {
            onLocationChangeRef.current({
              regionSlug: region.slug,
              areaSlug: '',
            });
          });
        }

        if (bounds) {
          fitBounds(bounds, 40, 7);
        } else {
          map.jumpTo({
            center: [THAILAND_CENTER.lng, THAILAND_CENTER.lat],
            zoom: DEFAULT_MAP_ZOOM,
          });
        }
      } else {
        // Region selected: only areas inside that region.
        const region = catalog.regions.find((item) => item.slug === regionSlug);
        const areas = areasForRegion(catalog, regionSlug);

        for (const area of areas) {
          addMarker(
            area.lat,
            area.lng,
            area.label,
            areaSlug === area.slug,
            false,
            () => {
              onLocationChangeRef.current({
                regionSlug: area.regionSlug,
                areaSlug: area.slug,
              });
            },
          );
        }

        const selected = areaSlug
          ? areas.find((area) => area.slug === areaSlug)
          : undefined;

        if (selected) {
          map.jumpTo({ center: [selected.lng, selected.lat], zoom: 14 });
        } else if (bounds) {
          fitBounds(bounds, 48, 12);
        } else if (region) {
          map.jumpTo({ center: [region.lng, region.lat], zoom: 11 });
        }
      }

      markersRef.current = nextMarkers;
    });

    return () => {
      cancelled = true;
    };
  }, [catalog, regionSlug, areaSlug, mapState]);

  if (mapState === 'error') {
    return (
      <div className="project-filters-map project-filters-map--placeholder">
        <p className="muted">{t('filters.mapUnavailable')}</p>
        {errorDetail ? (
          <p className="project-filters-map-loading muted">{errorDetail}</p>
        ) : null}
      </div>
    );
  }

  return (
    <div className="project-filters-map-wrap">
      <div
        ref={containerRef}
        className="project-filters-map"
        role="application"
        aria-label={t('filters.mapAria')}
      />
      {mapState === 'loading' && (
        <p className="project-filters-map-loading muted">{t('filters.mapLoading')}</p>
      )}
      <p className="muted project-filters-map-hint">{t('filters.mapHint')}</p>
    </div>
  );
}
