import type { StyleSpecification } from 'maplibre-gl';

/**
 * Xəritə lövhələri. Standart: OpenStreetMap (yalnız inkişaf və kiçik yük üçün —
 * OSM lövhə siyasətinə bax). İstehsalda VITE_TILE_URL ilə öz/lisenziyalı lövhə provayderinizi göstərin.
 */
const TILE_URL =
  (import.meta.env.VITE_TILE_URL as string | undefined) ?? 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';

const ATTRIBUTION =
  (import.meta.env.VITE_TILE_ATTRIBUTION as string | undefined) ??
  '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors';

export const BAKU_CENTER: [number, number] = [49.8671, 40.4093];

export const mapStyle: StyleSpecification = {
  version: 8,
  sources: {
    base: {
      type: 'raster',
      tiles: [TILE_URL],
      tileSize: 256,
      maxzoom: 19,
      attribution: ATTRIBUTION,
    },
  },
  layers: [
    {
      id: 'base',
      type: 'raster',
      source: 'base',
      paint: {
        'raster-saturation': -0.55,
        'raster-contrast': 0.08,
        'raster-brightness-max': 0.92,
      },
    },
  ],
};
