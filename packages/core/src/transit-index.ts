import { DEFAULT_ASSUMPTIONS, type Assumptions } from './assumptions';
import { haversineM, SpatialGrid } from './geo';
import type { Network, Route, Stop } from './types';

/**
 * Şəbəkənin sürətli axtarış üçün hazırlanmış indeksi.
 * Bir dəfə qurulur, sonra bütün sorğular üçün istifadə olunur.
 */
export class TransitIndex {
  readonly stops: Stop[];
  readonly routes: Route[];
  readonly cfg: Assumptions;

  /** route index -> stop index-lər (həll olunmayan stopId-lər atılır) */
  readonly routeStops: number[][] = [];
  /** route index -> dayanacaq boyu yığılmış düz xətt məsafə (metr) */
  readonly routeCum: Float64Array[] = [];
  /** route index -> ride-node ofseti */
  readonly rideOffset: number[] = [];
  readonly rideRoute: Int32Array;
  readonly rideIdx: Int32Array;
  readonly nRide: number;
  /** stop index -> [route index, mövqe] siyahısı */
  readonly stopRoutes: Array<Array<[number, number]>>;
  readonly grid: SpatialGrid;
  readonly stopIndexById = new Map<string, number>();
  readonly routeIndexById = new Map<string, number>();

  constructor(network: Network, cfg: Assumptions = DEFAULT_ASSUMPTIONS) {
    this.cfg = cfg;
    this.stops = network.stops;
    this.routes = network.routes;
    this.stops.forEach((s, i) => this.stopIndexById.set(s.id, i));
    this.routes.forEach((r, i) => this.routeIndexById.set(r.id, i));
    this.stopRoutes = this.stops.map(() => []);
    this.grid = new SpatialGrid(this.stops);

    let offset = 0;
    const rideRoute: number[] = [];
    const rideIdx: number[] = [];

    this.routes.forEach((route, r) => {
      const idxs: number[] = [];
      for (const id of route.stopIds) {
        const si = this.stopIndexById.get(id);
        if (si !== undefined) idxs.push(si);
      }
      const usable = idxs.length >= 2 ? idxs : [];
      this.routeStops.push(usable);

      const cum = new Float64Array(usable.length);
      for (let i = 1; i < usable.length; i++) {
        cum[i] = cum[i - 1] + haversineM(this.stops[usable[i - 1]], this.stops[usable[i]]);
      }
      this.routeCum.push(cum);

      this.rideOffset.push(offset);
      usable.forEach((si, i) => {
        this.stopRoutes[si].push([r, i]);
        rideRoute.push(r);
        rideIdx.push(i);
      });
      offset += usable.length;
    });

    this.nRide = offset;
    this.rideRoute = Int32Array.from(rideRoute);
    this.rideIdx = Int32Array.from(rideIdx);
  }

  /** Verilən nöqtəyə yaxın dayanacaqlar. */
  nearbyStops(center: { lat: number; lon: number }, radiusM: number) {
    return this.grid
      .query(center, radiusM)
      .map(({ index, distM }) => ({ stop: this.stops[index], index, distM }));
  }
}
