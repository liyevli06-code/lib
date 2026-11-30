import { haversineM } from './geo';
import { MinHeap } from './heap';
import type { LatLon } from './types';

type Shape = [number, number][][];

interface Graph {
  pts: LatLon[];
  adj: { to: number; w: number }[][];
}

const graphs = new WeakMap<object, Graph>();
const key = (lon: number, lat: number) => `${lon.toFixed(6)},${lat.toFixed(6)}`;

/** Marşrutun real yol xətti (OSM yolları) qraf kimi qurulur: ortaq nöqtələr birləşdirilir. */
function buildGraph(shape: Shape): Graph {
  const cached = graphs.get(shape);
  if (cached) return cached;
  const ids = new Map<string, number>();
  const pts: LatLon[] = [];
  const adj: { to: number; w: number }[][] = [];
  const node = (lon: number, lat: number) => {
    const k = key(lon, lat);
    let id = ids.get(k);
    if (id === undefined) {
      id = pts.length;
      ids.set(k, id);
      pts.push({ lat, lon });
      adj.push([]);
    }
    return id;
  };
  for (const seg of shape) {
    for (let i = 0; i + 1 < seg.length; i++) {
      const a = node(seg[i][0], seg[i][1]);
      const b = node(seg[i + 1][0], seg[i + 1][1]);
      if (a === b) continue;
      const w = haversineM(pts[a], pts[b]);
      adj[a].push({ to: b, w });
      adj[b].push({ to: a, w });
    }
  }
  const g = { pts, adj };
  graphs.set(shape, g);
  return g;
}

function nearestNode(g: Graph, p: LatLon): { id: number; distM: number } | null {
  let best = -1;
  let bd = Infinity;
  for (let i = 0; i < g.pts.length; i++) {
    // sürətli kobud filtr (~0,003° ≈ 300 m)
    if (Math.abs(g.pts[i].lat - p.lat) > 0.003 || Math.abs(g.pts[i].lon - p.lon) > 0.004) continue;
    const d = haversineM(g.pts[i], p);
    if (d < bd) {
      bd = d;
      best = i;
    }
  }
  return best < 0 ? null : { id: best, distM: bd };
}

function shortest(g: Graph, from: number, to: number, limitM: number): number[] | null {
  const dist = new Map<number, number>([[from, 0]]);
  const prev = new Map<number, number>();
  const heap = new MinHeap();
  heap.push(0, from);
  while (heap.size > 0) {
    const top = heap.pop();
    if (!top) break;
    const { priority: d, value: u } = top;
    if (d > (dist.get(u) ?? Infinity)) continue;
    if (u === to) {
      const path = [u];
      for (let v = u; v !== from; ) {
        v = prev.get(v) as number;
        path.push(v);
      }
      return path.reverse();
    }
    if (d > limitM) break;
    for (const e of g.adj[u]) {
      const nd = d + e.w;
      if (nd < (dist.get(e.to) ?? Infinity)) {
        dist.set(e.to, nd);
        prev.set(e.to, u);
        heap.push(nd, e.to);
      }
    }
  }
  return null;
}

/**
 * Avtobusun keçdiyi dayanacaqları marşrutun real yol xətti boyunca birləşdirir (binaların üstündən düz xətt əvəzinə).
 * Hər iki ardıcıl dayanacaq üçün yol xəttində ən qısa yol axtarılır. Yol xətti yoxdursa, dayanacaqdan uzaqdırsa və ya
 * tapılan yol düz xəttdən qeyri-adi uzundursa, həmin hissə üçün dayanacaqlar arası düz xətt qalır (uydurma yol çəkilmir).
 */
export function snapRideToShape(shape: Shape | null | undefined, stops: LatLon[], maxSnapM = 120): LatLon[] {
  if (!shape || shape.length === 0 || stops.length < 2) return stops.map((s) => ({ lat: s.lat, lon: s.lon }));
  const g = buildGraph(shape);
  const out: LatLon[] = [];
  const push = (p: LatLon) => {
    const last = out[out.length - 1];
    if (!last || last.lat !== p.lat || last.lon !== p.lon) out.push({ lat: p.lat, lon: p.lon });
  };
  for (let i = 0; i + 1 < stops.length; i++) {
    const a = stops[i];
    const b = stops[i + 1];
    push(a);
    const na = nearestNode(g, a);
    const nb = nearestNode(g, b);
    if (!na || !nb || na.distM > maxSnapM || nb.distM > maxSnapM) continue;
    const straight = haversineM(a, b);
    const path = shortest(g, na.id, nb.id, Math.max(400, straight * 3));
    if (!path) continue;
    let len = 0;
    for (let k = 0; k + 1 < path.length; k++) len += haversineM(g.pts[path[k]], g.pts[path[k + 1]]);
    if (len > straight * 3 + 200) continue;
    for (const id of path) push(g.pts[id]);
  }
  push(stops[stops.length - 1]);
  return out;
}
