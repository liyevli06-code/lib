/** Bakı və ətrafı (təxmini sərhəd qutusu): güney, qərb, şimal, şərq */
export const BAKU_BBOX = [40.2, 49.55, 40.6, 50.25] as const;

export function buildQuery(bbox: readonly number[] = BAKU_BBOX): string {
  const b = bbox.join(',');
  return `[out:json][timeout:300];
relation["type"="route"]["route"="bus"](${b})->.rels;
.rels out body;
node(r.rels)->.nodes;
.nodes out body;
way(r.rels)->.ways;
.ways out geom;`;
}

export interface OverpassElement {
  type: 'node' | 'way' | 'relation';
  id: number;
  lat?: number;
  lon?: number;
  tags?: Record<string, string>;
  geometry?: { lat: number; lon: number }[];
  members?: { type: 'node' | 'way' | 'relation'; ref: number; role: string }[];
}

export interface OverpassResponse {
  elements: OverpassElement[];
}

export async function fetchOverpass(
  url = process.env.OVERPASS_URL ?? 'https://overpass-api.de/api/interpreter',
  query = buildQuery(),
): Promise<OverpassResponse> {
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      'User-Agent': 'SmartRoute-data-pipeline/0.1 (https://github.com/liyevli06-code/lib)',
    },
    body: new URLSearchParams({ data: query }),
  });
  if (!res.ok) {
    throw new Error(`Overpass ${res.status} ${res.statusText}`);
  }
  return (await res.json()) as OverpassResponse;
}
