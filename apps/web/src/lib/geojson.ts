import { snapRideToShape } from '@smartroute/core';
import type { Itinerary, RideLeg, Route } from '@smartroute/core/types';

type Coord = [number, number];

export interface ItineraryGeo {
  walk: GeoJSON.FeatureCollection;
  ride: GeoJSON.FeatureCollection;
  points: GeoJSON.FeatureCollection;
  bounds: [Coord, Coord] | null;
}

const line = (coords: Coord[], props: GeoJSON.GeoJsonProperties): GeoJSON.Feature => ({
  type: 'Feature',
  properties: props,
  geometry: { type: 'LineString', coordinates: coords },
});

const pt = (c: Coord, props: GeoJSON.GeoJsonProperties): GeoJSON.Feature => ({
  type: 'Feature',
  properties: props,
  geometry: { type: 'Point', coordinates: c },
});

/**
 * Marşrutu xəritə qatlarına çevirir.
 * Qeyd: avtobus hissəsi minmə və düşmə arasındakı dayanacaqları birləşdirən xətdir
 * (dayanacaqlar arası düz xətt). Real yol xətti ayrıca, solğun rəngdə göstərilir.
 */
export function itineraryToGeo(it: Itinerary, routes: Route[] = []): ItineraryGeo {
  const shapeOf = new Map(routes.map((r) => [r.id, r.shape]));
  const walk: GeoJSON.Feature[] = [];
  const ride: GeoJSON.Feature[] = [];
  const points: GeoJSON.Feature[] = [];
  const all: Coord[] = [];
  let rideNo = -1;

  it.legs.forEach((leg, i) => {
    if (leg.type === 'walk') {
      const a: Coord = [leg.from.lon, leg.from.lat];
      const b: Coord = [leg.to.lon, leg.to.lat];
      walk.push(line([a, b], {}));
      all.push(a, b);
      return;
    }
    // real yol xətti yüklənibsə, avtobus xətti yol boyunca çəkilir; yoxdursa dayanacaqlar arası düz xətt
    const coords = snapRideToShape(shapeOf.get(leg.routeId), leg.stops).map((s): Coord => [s.lon, s.lat]);
    rideNo += 1;
    ride.push(line(coords, { ref: leg.routeRef, idx: rideNo }));
    all.push(...coords);

    const nextRide = it.legs.slice(i + 1).find((l) => l.type === 'ride');
    points.push(
      pt([leg.boardStop.lon, leg.boardStop.lat], {
        kind: 'board',
        label: `${leg.routeRef} · min`,
      }),
      pt([leg.alightStop.lon, leg.alightStop.lat], {
        kind: nextRide ? 'transfer' : 'alight',
        label: nextRide ? 'Dəyişmə' : 'Düş',
      }),
    );
  });

  let bounds: [Coord, Coord] | null = null;
  if (all.length > 0) {
    const lons = all.map((c) => c[0]);
    const lats = all.map((c) => c[1]);
    bounds = [
      [Math.min(...lons), Math.min(...lats)],
      [Math.max(...lons), Math.max(...lats)],
    ];
  }
  return {
    walk: { type: 'FeatureCollection', features: walk },
    ride: { type: 'FeatureCollection', features: ride },
    points: { type: 'FeatureCollection', features: points },
    bounds,
  };
}

export function rideLegs(it: Itinerary): RideLeg[] {
  return it.legs.filter((l): l is RideLeg => l.type === 'ride');
}

export function routeShapeCollection(routes: Route[]): GeoJSON.FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: routes.flatMap((r) =>
      (r.shape ?? []).map((seg) => line(seg as Coord[], { ref: r.ref })),
    ),
  };
}

export const EMPTY_FC: GeoJSON.FeatureCollection = { type: 'FeatureCollection', features: [] };

/** Dəqiqlik dairəsi (metr) — kiçik radiuslar üçün çoxbucaqlı yaxınlaşma. */
export function ringPolygon(lat: number, lon: number, radiusM: number, steps = 48): GeoJSON.FeatureCollection {
  const k = Math.cos((lat * Math.PI) / 180);
  const ring: Coord[] = [];
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * 2 * Math.PI;
    ring.push([lon + (Math.sin(a) * radiusM) / (111320 * k), lat + (Math.cos(a) * radiusM) / 110540]);
  }
  return {
    type: 'FeatureCollection',
    features: [{ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [ring] } }],
  };
}

export const lineFC = (pts: { lat: number; lon: number }[]): GeoJSON.FeatureCollection => ({
  type: 'FeatureCollection',
  features: pts.length < 2 ? [] : [line(pts.map((p): Coord => [p.lon, p.lat]), {})],
});
