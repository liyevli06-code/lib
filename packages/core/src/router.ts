import { describeAssumptions } from './assumptions';
import { haversineM } from './geo';
import { MinHeap } from './heap';
import { sortItineraries, sortKey } from './sort';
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

/** Hər variant üçün neçə alternativ (fərqli ilk avtobusla) axtarılır */
const ALTERNATIVES: Record<Variant, number> = {
  fastest: 3,
  least_walk: 1,
  fewest_transfers: 3,
  comfort: 1,
};
const MAX_RESULTS = 8;
const MAX_DIRECT = 4;
const PREV_ORIGIN = -2;

const walkMinutes = (index: TransitIndex, meters: number) => meters / ((index.cfg.walkSpeedKmh * 1000) / 60);
const named = (s: Stop): PlacePoint => ({ lat: s.lat, lon: s.lon, name: s.name });

function walkLeg(index: TransitIndex, a: PlacePoint, b: PlacePoint): WalkLeg | null {
  const m = haversineM(a, b) * index.cfg.walkDetourFactor;
  if (m < 5) return null;
  return { type: 'walk', from: a, to: b, distanceM: Math.round(m), durationMin: walkMinutes(index, m), estimated: true };
}

function rideLeg(index: TransitIndex, r: number, bi: number, ai: number): RideLeg {
  const { cfg, stops, routes } = index;
  const rs = index.routeStops[r];
  const route = routes[r];
  const segM = (index.routeCum[r][ai] - index.routeCum[r][bi]) * cfg.rideDetourFactor;
  const interval = route.schedule.intervalMin;
  return {
    type: 'ride',
    routeId: route.id,
    routeRef: route.ref,
    routeName: route.name,
    boardStop: stops[rs[bi]],
    alightStop: stops[rs[ai]],
    stopsCount: ai - bi,
    stops: rs.slice(bi, ai + 1).map((si) => stops[si]),
    rideMin: segM / ((cfg.busSpeedKmh * 1000) / 60),
    waitMin: interval !== null ? interval / 2 : cfg.assumedWaitMin,
    waitAssumed: interval === null,
    fareAzn: route.fareAzn,
  };
}

function finalize(legs: Leg[]): Itinerary | null {
  const rides = legs.filter((l): l is RideLeg => l.type === 'ride');
  if (rides.length === 0) return null;
  const walkM = legs.reduce((s, l) => s + (l.type === 'walk' ? l.distanceM : 0), 0);
  const totalMin = legs.reduce((s, l) => s + (l.type === 'walk' ? l.durationMin : l.rideMin + l.waitMin), 0);
  const fareComplete = rides.every((l) => l.fareAzn !== null);
  const fare = fareComplete ? Math.round(rides.reduce((s, l) => s + (l.fareAzn ?? 0), 0) * 100) / 100 : null;
  return {
    id: '',
    tags: [],
    legs,
    totalMin: Math.round(totalMin),
    walkM,
    transfers: rides.length - 1,
    fareAzn: fare,
    fareComplete,
  };
}

function signature(it: Itinerary): string {
  return it.legs
    .filter((l): l is RideLeg => l.type === 'ride')
    .map((l) => `${l.routeId}:${l.boardStop.id}>${l.alightStop.id}`)
    .join('|');
}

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
      ? { distanceM: Math.round(directM), durationMin: walkMinutes(index, directM) }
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

  // 1) Bütün birbaşa (dəyişməsiz) variantlar  2) Dijkstra profilləri + fərqli ilk avtobusla alternativlər
  const candidates: Itinerary[] = directItineraries(index, from, to, accessibleOnly);
  for (const variant of VARIANT_ORDER) {
    const banned = new Set<number>();
    for (let k = 0; k < ALTERNATIVES[variant]; k++) {
      const it = searchVariant(index, from, to, VARIANT_WEIGHTS[variant], accessibleOnly, banned);
      if (!it) break;
      candidates.push(it);
      const first = it.legs.find((l): l is RideLeg => l.type === 'ride');
      const ri = first ? index.routeIndexById.get(first.routeId) : undefined;
      if (ri === undefined) break;
      banned.add(ri);
    }
  }

  const unique = new Map<string, Itinerary>();
  for (const it of candidates) if (!unique.has(signature(it))) unique.set(signature(it), it);
  const all = [...unique.values()];

  // Variant qalibləri (etiketlər)
  const winners = new Map<Variant, Itinerary>();
  for (const v of VARIANT_ORDER) {
    const best = sortItineraries(all, v)[0];
    if (best) {
      best.tags.push(v);
      winners.set(v, best);
    }
  }

  // Seçim: qaliblər + ən yaxşı birbaşalar + vaxta görə doldurma
  const chosen = new Set<Itinerary>(winners.values());
  all
    .filter((i) => i.transfers === 0)
    .sort((a, b) => sortKey('fastest', a)[0] - sortKey('fastest', b)[0])
    .slice(0, MAX_DIRECT)
    .forEach((i) => chosen.add(i));
  for (const it of sortItineraries(all, 'fastest')) {
    if (chosen.size >= MAX_RESULTS) break;
    chosen.add(it);
  }
  const itineraries = sortItineraries([...chosen], 'fastest').map((it, i) => ({ ...it, id: `it-${i + 1}` }));

  return {
    itineraries,
    hasDirect: itineraries.some((i) => i.transfers === 0),
    walkOnly,
    assumptions: describeAssumptions(cfg),
    notes,
  };
}

/** Başlanğıc və təyinat arasında bir avtobusla (dəyişməsiz) gedən bütün marşrutlar (hər marşrut üçün ən yaxşı mindirmə/düşmə). */
export function directItineraries(
  index: TransitIndex,
  from: PlacePoint,
  to: PlacePoint,
  accessibleOnly: boolean,
): Itinerary[] {
  const { cfg, stops, routes } = index;
  const origins = index.grid.query(from, cfg.maxWalkToStopM);
  const dests = new Set(index.grid.query(to, cfg.maxWalkToStopM).map((d) => d.index));
  if (origins.length === 0 || dests.size === 0) return [];

  const best = new Map<number, Itinerary>();
  for (const o of origins) {
    const board = stops[o.index];
    if (accessibleOnly && board.wheelchair !== true) continue;
    for (const [r, i] of index.stopRoutes[o.index]) {
      if (accessibleOnly && routes[r].wheelchair === false) continue;
      const rs = index.routeStops[r];
      for (let j = i + 1; j < rs.length; j++) {
        if (!dests.has(rs[j])) continue;
        if (accessibleOnly && stops[rs[j]].wheelchair !== true) continue;
        const ride = rideLeg(index, r, i, j);
        const legs = [walkLeg(index, from, named(board)), ride, walkLeg(index, named(stops[rs[j]]), to)].filter(
          (l): l is Leg => l !== null,
        );
        const it = finalize(legs);
        if (!it) continue;
        const prev = best.get(r);
        if (!prev || it.totalMin < prev.totalMin) best.set(r, it);
      }
    }
  }
  return [...best.values()].sort((a, b) => a.totalMin - b.totalMin);
}

function searchVariant(
  index: TransitIndex,
  from: PlacePoint,
  to: PlacePoint,
  w: Weights,
  accessibleOnly: boolean,
  banned: Set<number>,
): Itinerary | null {
  const { cfg, stops, routes } = index;
  const nS = stops.length;
  const N = nS + index.nRide;
  const DEST = N;

  const dist = new Float64Array(N + 1).fill(Infinity);
  const prev = new Int32Array(N + 1).fill(-1);
  const heap = new MinHeap();

  const walkEdge = (meters: number) => ({ m: meters, min: walkMinutes(index, meters) });
  const relax = (v: number, cost: number, u: number) => {
    if (cost < dist[v]) {
      dist[v] = cost;
      prev[v] = u;
      heap.push(cost, v);
    }
  };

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
      // Piyada ardıcıllığı (piyada → piyada) olmasın: piyada ilə gəlinən dayanacaqdan yalnız avtobusa minilir.
      const byWalk = prev[u] === PREV_ORIGIN || (prev[u] >= 0 && prev[u] < nS);

      const dToDest = haversineM(stop, to);
      if (!byWalk && dToDest <= cfg.maxWalkToStopM) {
        const e = walkEdge(dToDest * cfg.walkDetourFactor);
        relax(DEST, cost + w.timeW * e.min + w.walkMW * e.m, u);
      }

      for (const { index: sj, distM } of byWalk ? [] : index.grid.query(stop, cfg.maxTransferWalkM)) {
        if (sj === u || distM < 1) continue;
        const e = walkEdge(distM * cfg.walkDetourFactor);
        relax(sj, cost + w.timeW * e.min + w.walkMW * e.m, u);
      }

      if (!accessibleOnly || stop.wheelchair === true) {
        for (const [r, i] of index.stopRoutes[u]) {
          if (banned.has(r)) continue;
          if (i >= index.routeStops[r].length - 1) continue;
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

      const alight = stops[rs[i]];
      if (!accessibleOnly || alight.wheelchair === true) relax(rs[i], cost, u);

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
  const { stops } = index;
  const nS = stops.length;

  const path: number[] = [];
  for (let v = DEST; v !== PREV_ORIGIN; v = prev[v]) {
    if (v < 0) return null;
    path.push(v);
  }
  path.reverse();

  const legs: Leg[] = [];
  const push = (l: Leg | null) => {
    if (l) legs.push(l);
  };

  push(walkLeg(index, from, named(stops[path[0]])));
  let k = 0;
  for (;;) {
    const u = path[k];
    const nxt = path[k + 1];
    if (nxt === DEST) {
      push(walkLeg(index, named(stops[u]), to));
      break;
    }
    if (nxt < nS) {
      push(walkLeg(index, named(stops[u]), named(stops[nxt])));
      k += 1;
      continue;
    }
    let j = k + 1;
    while (path[j + 1] >= nS && path[j + 1] !== DEST) j++;
    const r = index.rideRoute[path[k + 1] - nS];
    const bi = index.rideIdx[path[k + 1] - nS];
    const ai = index.rideIdx[path[j] - nS];
    legs.push(rideLeg(index, r, bi, ai));
    k = j + 1;
  }
  return finalize(legs);
}
