import type { Network, Route, Stop } from '../src/types';

/**
 * YALNIZ TEST ÜÇÜN uydurma şəbəkə (coğrafi olaraq Bakıya bənzəmir, real deyil).
 * Heç vaxt data/ qovluğuna və ya istehsal mühitinə düşməməlidir.
 */
const stop = (id: string, lat: number, lon: number, wheelchair: Stop['wheelchair'] = null): Stop => ({
  id,
  name: `S-${id}`,
  lat,
  lon,
  wheelchair,
});

const route = (id: string, ref: string, stopIds: string[], extra: Partial<Route> = {}): Route => ({
  id,
  ref,
  name: null,
  from: null,
  to: null,
  operator: null,
  stopIds,
  shape: null,
  fareAzn: null,
  fareSource: null,
  wheelchair: null,
  schedule: { intervalMin: null, openingHours: null },
  ...extra,
});

export function testNetwork(): Network {
  // A—B—C üfüqi xətt (route R1), C—D—E şaquli (route R2). C ortaq dəyişmə nöqtəsidir.
  const stops = [
    stop('A', 40.0, 49.0, true),
    stop('B', 40.0, 49.01, true),
    stop('C', 40.0, 49.02, true),
    stop('D', 40.01, 49.02, true),
    stop('E', 40.02, 49.02, true),
  ];
  const routes = [
    route('r1', '1', ['A', 'B', 'C'], { fareAzn: 0.6, fareSource: 'test' }),
    route('r2', '2', ['C', 'D', 'E'], { fareAzn: 0.6, fareSource: 'test', schedule: { intervalMin: 10, openingHours: null } }),
  ];
  return {
    meta: {
      city: 'test',
      generatedAt: '2000-01-01T00:00:00Z',
      sources: [],
      counts: { stops: stops.length, routes: routes.length },
      coverage: {
        routesWithFare: 2,
        routesWithSchedule: 1,
        routesWithShape: 0,
        stopsWithWheelchair: 5,
        stopsWithName: 5,
      },
    },
    stops,
    routes,
  };
}
