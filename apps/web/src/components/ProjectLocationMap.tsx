'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import type { Map as MapLibreMap } from 'maplibre-gl';
import { useTranslation } from '@/components/LocaleProvider';
import {
  createMapMarkerElement,
  describeMapError,
  getMapStyleUrl,
  loadMapLibre,
  supportsWebGl2,
} from '@/lib/map';
import {
  fetchLocationCatalog,
  type LocationCatalog,
} from '@/lib/locations';

interface ProjectLocationMapProps {
  regionSlug: string;
  areaSlug?: string | null;
  caption?: string | null;
}

function resolvePoint(
  catalog: LocationCatalog,
  regionSlug: string,
  areaSlug?: string | null,
): { lat: number; lng: number; label: string; zoom: number } | null {
  if (areaSlug) {
    const area = catalog.areas.find((item) => item.slug === areaSlug);
    if (area) {
      return {
        lat: area.lat,
        lng: area.lng,
        label: area.label,
        // City district — slightly closer than amphoe overview.
        zoom: 15,
      };
    }
  }

  const region = catalog.regions.find((item) => item.slug === regionSlug);
  if (!region) {
    return null;
  }

  return {
    lat: region.lat,
    lng: region.lng,
    label: region.label,
    // Closer city-district framing when only the region is known.
    zoom: 14,
  };
}

export function ProjectLocationMap({
  regionSlug,
  areaSlug = null,
  caption = null,
}: ProjectLocationMapProps) {
  const { t } = useTranslation();
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const [catalog, setCatalog] = useState<LocationCatalog | null>(null);
  const [mapState, setMapState] = useState<'idle' | 'loading' | 'ready' | 'hidden'>(
    'idle',
  );

  useEffect(() => {
    let cancelled = false;
    void fetchLocationCatalog()
      .then((next) => {
        if (!cancelled) {
          setCatalog(next);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setMapState('hidden');
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const point = useMemo(
    () => (catalog ? resolvePoint(catalog, regionSlug, areaSlug) : null),
    [catalog, regionSlug, areaSlug],
  );

  useEffect(() => {
    if (!point) {
      if (catalog) {
        setMapState('hidden');
      }
      return;
    }

    let cancelled = false;
    setMapState('loading');

    if (!supportsWebGl2()) {
      setMapState('hidden');
      return;
    }

    void loadMapLibre()
      .then((maplibregl) => {
        if (cancelled || !containerRef.current) {
          return;
        }

        mapRef.current?.remove();
        mapRef.current = null;

        const map = new maplibregl.Map({
          container: containerRef.current,
          style: getMapStyleUrl(),
          center: [point.lng, point.lat],
          zoom: point.zoom,
          attributionControl: { compact: true },
          // Decorative preview of the project area: no panning, zooming or rotation.
          interactive: false,
          dragRotate: false,
          pitchWithRotate: false,
        });
        mapRef.current = map;

        const element = createMapMarkerElement({
          label: point.label,
          selected: true,
          large: true,
        });
        element.tabIndex = -1;
        element.style.pointerEvents = 'none';
        new maplibregl.Marker({ element })
          .setLngLat([point.lng, point.lat])
          .addTo(map);

        map.on('load', () => {
          if (!cancelled) {
            setMapState('ready');
          }
        });
        map.on('error', (event: { error?: unknown }) => {
          if (!cancelled && !map.loaded()) {
            console.error('[map]', describeMapError(event?.error), event);
            setMapState('hidden');
          }
        });
      })
      .catch(() => {
        if (!cancelled) {
          setMapState('hidden');
        }
      });

    return () => {
      cancelled = true;
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, [catalog, point]);

  if (!point || mapState === 'hidden') {
    return null;
  }

  const trimmedCaption = caption?.trim() || null;

  return (
    <div className="project-hero-map">
      <p className="project-hero-map-label">{t('projectHero.locationMap')}</p>
      <div
        ref={containerRef}
        className="project-hero-map-canvas"
        role="img"
        aria-label={
          trimmedCaption
            ? t('projectHero.locationMapAriaNamed', {
                location: trimmedCaption,
              })
            : t('projectHero.locationMapAria')
        }
      />
      {mapState !== 'ready' && (
        <p className="project-hero-map-loading muted">
          {t('filters.mapLoading')}
        </p>
      )}
      {trimmedCaption ? (
        <p className="project-hero-map-caption muted">{trimmedCaption}</p>
      ) : null}
    </div>
  );
}
