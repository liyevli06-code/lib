import type { LatLon } from './types';

const EARTH_R = 6371000;
const rad = (d: number) => (d * Math.PI) / 180;

export function haversineM(a: LatLon, b: LatLon): number {
  const dLat = rad(b.lat - a.lat);
  const dLon = rad(b.lon - a.lon);
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_R * Math.asin(Math.min(1, Math.sqrt(s)));
}

/** Sadə kvadrat şəbəkə indeksi: yaxın nöqtələri tez tapmaq üçün. */
export class SpatialGrid {
  private readonly cell = 0.01; // dərəcə (~1.1 km)
  private readonly cells = new Map<string, number[]>();
  private readonly points: LatLon[];

  constructor(points: LatLon[]) {
    this.points = points;
    points.forEach((p, i) => {
      const key = this.key(p.lat, p.lon);
      const arr = this.cells.get(key);
      if (arr) arr.push(i);
      else this.cells.set(key, [i]);
    });
  }

  private key(lat: number, lon: number): string {
    return `${Math.floor(lat / this.cell)}:${Math.floor(lon / this.cell)}`;
  }

  /** `center`-dən `radiusM` metr daxilindəki nöqtələr (məsafəyə görə sıralı). */
  query(center: LatLon, radiusM: number): { index: number; distM: number }[] {
    const latDeg = radiusM / 111320;
    const lonDeg = radiusM / (111320 * Math.max(0.2, Math.cos(rad(center.lat))));
    const r0 = Math.floor((center.lat - latDeg) / this.cell);
    const r1 = Math.floor((center.lat + latDeg) / this.cell);
    const c0 = Math.floor((center.lon - lonDeg) / this.cell);
    const c1 = Math.floor((center.lon + lonDeg) / this.cell);
    const out: { index: number; distM: number }[] = [];
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        const arr = this.cells.get(`${r}:${c}`);
        if (!arr) continue;
        for (const index of arr) {
          const distM = haversineM(center, this.points[index]);
          if (distM <= radiusM) out.push({ index, distM });
        }
      }
    }
    out.sort((a, b) => a.distM - b.distM);
    return out;
  }
}
