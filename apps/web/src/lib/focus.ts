import type { Itinerary, LatLon, Leg, Stop } from '@smartroute/core/types';

type Coord = [number, number];

/** Xəritənin nəyə yaxınlaşacağını bildirir. `id` hər dəfə artır ki, eyni hədəfə təkrar fokus mümkün olsun. */
export interface MapFocus {
  id: number;
  bounds?: [Coord, Coord];
  center?: Coord;
  zoom?: number;
  /** vurğulanan dayanacaq / nöqtə */
  highlight?: LatLon | null;
}

let seq = 0;

export const focusPoint = (p: LatLon, zoom = 16.5): MapFocus => ({
  id: ++seq,
  center: [p.lon, p.lat],
  zoom,
  highlight: { lat: p.lat, lon: p.lon },
});

export function focusPoints(points: LatLon[]): MapFocus {
  const lons = points.map((p) => p.lon);
  const lats = points.map((p) => p.lat);
  return {
    id: ++seq,
    bounds: [
      [Math.min(...lons), Math.min(...lats)],
      [Math.max(...lons), Math.max(...lats)],
    ],
  };
}

export const legPoints = (leg: Leg): LatLon[] => (leg.type === 'walk' ? [leg.from, leg.to] : leg.stops);

export const focusLeg = (leg: Leg): MapFocus => focusPoints(legPoints(leg));

export const focusStop = (s: Pick<Stop, 'lat' | 'lon'>): MapFocus => focusPoint(s);

export const focusItinerary = (it: Itinerary): MapFocus => focusPoints(it.legs.flatMap(legPoints));

/** Vurğulamanı təmizləyir (panel bağlananda xəritə əvvəlki vəziyyətə qayıdır). */
export const clearFocus = (): MapFocus => ({ id: ++seq, highlight: null });
