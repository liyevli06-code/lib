import type { Itinerary, Variant } from './types';

export const comfortScore = (it: Itinerary): number => it.totalMin + 0.03 * it.walkM + 12 * it.transfers;

/** Variant üzrə müqayisə açarı (kiçik = yaxşı). */
export function sortKey(variant: Variant, it: Itinerary): number[] {
  switch (variant) {
    case 'fastest':
      return [it.totalMin, it.walkM];
    case 'least_walk':
      return [it.walkM, it.totalMin];
    case 'fewest_transfers':
      return [it.transfers, it.totalMin];
    case 'comfort':
      return [comfortScore(it), it.totalMin];
  }
}

const cmp = (a: number[], b: number[]): number => {
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] - b[i];
  return 0;
};

export function sortItineraries(list: Itinerary[], variant: Variant): Itinerary[] {
  return [...list].sort((x, y) => cmp(sortKey(variant, x), sortKey(variant, y)));
}
