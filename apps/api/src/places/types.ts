import type { PlaceSuggestion } from '@smartroute/core';

export interface SuggestQuery {
  q: string;
  /** Üstünlük vermək üçün mərkəz (standart: Bakı mərkəzi) */
  lat: number;
  lon: number;
  limit: number;
}

export interface SuggestProvider {
  readonly name: string;
  suggest(query: SuggestQuery, signal?: AbortSignal): Promise<PlaceSuggestion[]>;
}

/** Bakı və Abşeron: [minLon, minLat, maxLon, maxLat]. Nəticələr bu qutudan kənara çıxmır. */
export const BAKU_BOUNDS = [49.45, 40.2, 50.4, 40.65] as const;
export const BAKU_CENTER = { lat: 40.4093, lon: 49.8671 } as const;

export const inBaku = (lat: number, lon: number): boolean =>
  lon >= BAKU_BOUNDS[0] && lat >= BAKU_BOUNDS[1] && lon <= BAKU_BOUNDS[2] && lat <= BAKU_BOUNDS[3];
