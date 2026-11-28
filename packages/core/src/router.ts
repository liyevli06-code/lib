import { describeAssumptions } from './assumptions';
import { haversineM } from './geo';
import { MinHeap } from './heap';
import type { TransitIndex } from './transit-index';
import type {
  Itinerary,
  Leg,
  PlacePoint,
  RideLeg,
  SearchOptions,
  SearchResult,
  Stop,
  Variant,
  WalkLeg,
} from './types';

interface Weights {
  /** 1 dəqiqə vaxtın qiyməti */
  timeW: number;
  /** 1 metr piyadanın əlavə qiyməti */
  walkMW: number;
  /** Hər avtobusa minişin əlavə qiyməti */
  boardW: number;
}

const VARIANT_WEIGHTS: Record<Variant, Weights> = {
  fastest: { timeW: 1, walkMW: 0, boardW: 0 },
  least_walk: { timeW: 0.2, walkMW: 1, boardW: 0 },
  fewest_transfers: { timeW: 1, walkMW: 0, boardW: 30 },
  comfort: { timeW: 1, walkMW: 0.03, boardW: 12 },
};

export const VARIANT_ORDER: Variant[] = ['fastest', 'least_walk', 'fewest_transfers', 'comfort'];

const PREV_ORIGIN = -2;

export function searchItineraries(
  index: TransitIndex,
  from: PlacePoint,
  to: PlacePoint,
  options: SearchOptions = {},
): SearchResult {
  const { cfg } = index;
  const notes: string[] = [];
  const accessibleOnly = options.accessibleOnly === true;

  const directM = haversineM(from, to) * cfg.walkDetourFactor;
  const walkOnly =
    directM <= cfg.walkOnlyMaxM
      ? { distanceM: Math.round(directM), durationMin: walkMin(index, directM) }
      : null;

  if (index.nearbyStops(from, cfg.maxWalkToStopM).length === 0) {
    notes.push(`Başlanğıc nöqtəsindən ${cfg.maxWalkToStopM} m daxilində dayanacaq tapılmadı.`);
  }
  if (index.nearbyStops(to, cfg.maxWalkToStopM).length === 0) {
    notes.push(`Təyinat nöqtəsindən ${cfg.maxWalkToStopM} m daxilində dayanacaq tapılmadı.`);
  }
  if (accessibleOnly && !index.stops.some((s) => s.wheelchair === true)) {
    notes.push(
      'Mənbə məlumatında əlçatan (əlilliyi olan şəxslər üçün uyğun) dayanacaq qeydə alınmayıb, ona görə bu filtr üzrə nəticə tapılmır.',
    );
  }

  const bySignature = new Map<string, Itinerary>();
  for (const variant of VARIANT_ORDER) {
    const it = searchVariant(index, from, to, VARIANT_WEIGHTS[variant], accessibleOnly);
    if (!it) continue;
    const sig = signature(it);
    const existing = bySignature.get(sig);
    if (existing) existing.tags.push(variant);
    else bySignature.set(sig, { ...it, id: `it-${bySignature.size + 1}`, tags: [variant] });
  }

  return {
    itineraries: [...bySignature.values()],
    walkOnly,
    assumptions: describeAssumptions(cfg),
    notes,
  };
}

function signature(it: Itinerary): string {
  return it.legs
    .filter((l): l is RideLeg => l.type === 'ride')
    .map((l) => `${l.routeId}:${l.boardStop.id}>${l.alightStop.id}`)
    .join('|');
}

function walkMin(index: TransitIndex, meters: number): number {
  return meters / ((index.cfg.walkSpeedKmh * 1000) / 60);
}

function searchVariant(
  index: TransitIndex,
  from: PlacePoint,
  to: PlacePoint,
  w: Weights,
  accessibleOnly: boolean,
): Itinerary | null {
  const { cfg, stops, routes } = index;
  const nS = stops.length;
  const N = nS + index.nRide;
  const DEST = N;

  const dist = new Float64Array(N + 1).fill(Infinity);
  const prev = new Int32Array(N + 1).fill(-1);
  const heap = new MinHeap();

  const walkEdge = (meters: number) => ({
    m: meters,
    min: walkMin(index, meters),
  });
  const relax = (v: number, cost: number, u: number) => {
    if (cost < dist[v]) {
      dist[v] = cost;
      prev[v] = u;
      heap.push(cost, v);
    }
  };

  // Başlanğıc: piyada ilə yaxın dayanacaqlara
  for (const { index: si, distM } of index.grid.query(from, cfg.maxWalkToStopM)) {
    const e = walkEdge(distM * cfg.walkDetourFactor);
    relax(si, w.timeW * e.min + w.walkMW * e.m, PREV_ORIGIN);
  }

  const boardWait = (r: number) => {
    const interval = routes[r].schedule.intervalMin;
    return interval !== null ? interval / 2 : cfg.assumedWaitMin;
  };

  while (heap.size > 0) {
    const top = heap.pop();
    if (!top) break;
    const { priority: cost, value: u } = top;
    if (cost > dist[u]) continue;
    if (u === DEST) break;

    if (u < nS) {
      const stop = stops[u];

      // Təyinata piyada
      const dToDest = haversineM(stop, to);
      if (dToDest <= cfg.maxWalkToStopM) {
        const e = walkEdge(dToDest * cfg.walkDetourFactor);
        relax(DEST, cost + w.timeW * e.min + w.walkMW * e.m, u);
      }

      // Yaxın dayanacağa piyada keçid
      for (const { index: sj, distM } of index.grid.query(stop, cfg.maxTransferWalkM)) {
        if (sj === u || distM < 1) continue;
        const e = walkEdge(distM * cfg.walkDetourFactor);
        relax(sj, cost + w.timeW * e.min + w.walkMW * e.m, u);
      }

      // Avtobusa minmək
      if (!accessibleOnly || stop.wheelchair === true) {
        for (const [r, i] of index.stopRoutes[u]) {
          if (i >= index.routeStops[r].length - 1) continue; // son dayanacaq
          if (accessibleOnly && routes[r].wheelchair === false) continue;
          const node = nS + index.rideOffset[r] + i;
          relax(node, cost + w.timeW * boardWait(r) + w.boardW, u);
        }
      }
    } else {
      const k = u - nS;
      const r = index.rideRoute[k];
      const i = index.rideIdx[k];
      const rs = index.routeStops[r];

      // Düşmək
      const alight = stops[rs[i]];
      if (!accessibleOnly || alight.wheelchair === true) relax(rs[i], cost, u);

      // Növbəti dayanacağa
      if (i + 1 < rs.length) {
        const segM = (index.routeCum[r][i + 1] - index.routeCum[r][i]) * cfg.rideDetourFactor;
        const min = segM / ((cfg.busSpeedKmh * 1000) / 60);
        relax(u + 1, cost + w.timeW * min, u);
      }
    }
  }

  if (!Number.isFinite(dist[DEST])) return null;
  return reconstruct(index, from, to, prev, DEST);
}

function reconstruct(
  index: TransitIndex,
  from: PlacePoint,
  to: PlacePoint,
  prev: Int32Array,
  DEST: number,
): Itinerary | null {
  const { cfg, stops, routes } = index;
  const nS = stops.length;

  const path: number[] = [];
  for (let v = DEST; v !== PREV_ORIGIN; v = prev[v]) {
    if (v < 0) return null;
    path.push(v);
  }
  path.reverse();

  const legs: Leg[] = [];
  const named = (s: Stop): PlacePoint => ({ lat: s.lat, lon: s.lon, name: s.name });

  const pushWalk = (a: PlacePoint, b: PlacePoint) => {
    const m = haversineM(a, b) * cfg.walkDetourFactor;
    if (m < 5) return;
    const leg: WalkLeg = {
      type: 'walk',
      from: a,
      to: b,
      distanceM: Math.round(m),
      durationMin: walkMin(index, m),
      estimated: true,
    };
    legs.push(leg);
  };

  pushWalk(from, named(stops[path[0]]));
  let k = 0;
  for (;;) {
    const u = path[k];
    const nxt = path[k + 1];
    if (nxt === DEST) {
      pushWalk(named(stops[u]), to);
      break;
    }
    if (nxt < nS) {
      pushWalk(named(stops[u]), named(stops[nxt]));
      k += 1;
      continue;
    }
    let j = k + 1;
    while (path[j + 1] >= nS && path[j + 1] !== DEST) j++;
    const r = index.rideRoute[path[k + 1] - nS];
    const bi = index.rideIdx[path[k + 1] - nS];
    const ai = index.rideIdx[path[j] - nS];
    const rs = index.routeStops[r];
    const route = routes[r];
    const segM = (index.routeCum[r][ai] - index.routeCum[r][bi]) * cfg.rideDetourFactor;
    const interval = route.schedule.intervalMin;
    const rideStops = rs.slice(bi, ai + 1).map((si) => stops[si]);
    const ride: RideLeg = {
      type: 'ride',
      routeId: route.id,
      routeRef: route.ref,
      routeName: route.name,
      boardStop: stops[rs[bi]],
      alightStop: stops[rs[ai]],
      stopsCount: ai - bi,
      stops: rideStops,
      rideMin: segM / ((cfg.busSpeedKmh * 1000) / 60),
      waitMin: interval !== null ? interval / 2 : cfg.assumedWaitMin,
      waitAssumed: interval === null,
      fareAzn: route.fareAzn,
    };
    legs.push(ride);
    k = j + 1;
  }

  const rides = legs.filter((l): l is RideLeg => l.type === 'ride');
  if (rides.length === 0) return null;
  const walkM = legs.reduce((s, l) => s + (l.type === 'walk' ? l.distanceM : 0), 0);
  const totalMin = legs.reduce(
    (s, l) => s + (l.type === 'walk' ? l.durationMin : l.rideMin + l.waitMin),
    0,
  );
  const fareComplete = rides.every((l) => l.fareAzn !== null);

  return {
    id: '',
    tags: [],
    legs,
    totalMin: Math.round(totalMin),
    walkM,
    transfers: rides.length - 1,
    fareAzn: fareComplete ? round2(rides.reduce((s, l) => s + (l.fareAzn ?? 0), 0)) : null,
    fareComplete,
  };
}

const round2 = (n: number) => Math.round(n * 100) / 100;
