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

/** İctimai Overpass güzgüləri; biri işləməsə növbətisi yoxlanılır. */
export const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
];

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function fetchOverpass(
  endpoints: string[] = process.env.OVERPASS_URL ? [process.env.OVERPASS_URL] : OVERPASS_ENDPOINTS,
  query = buildQuery(),
  fetchImpl: typeof fetch = fetch,
  retryDelayMs = 5000,
): Promise<OverpassResponse> {
  const errors: string[] = [];
  for (const url of endpoints) {
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        const res = await fetchImpl(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
            'User-Agent': 'SmartRoute-data-pipeline/0.1 (https://github.com/liyevli06-code/lib)',
          },
          body: new URLSearchParams({ data: query }),
          signal: AbortSignal.timeout(330_000),
        });
        if (res.ok) {
          const body = (await res.json()) as OverpassResponse;
          if (Array.isArray(body.elements)) return body;
          errors.push(`${url}: gözlənilməz cavab formatı`);
        } else {
          errors.push(`${url}: HTTP ${res.status}`);
        }
      } catch (e) {
        const cause = (e as { cause?: { code?: string } }).cause?.code;
        errors.push(`${url}: ${cause ?? (e as Error).message}`);
      }
      console.warn(`[overpass] ${errors[errors.length - 1]} (cəhd ${attempt}/2)`);
      if (attempt < 2) await sleep(retryDelayMs);
    }
  }
  throw new Error(`Overpass əlçatan deyil:\n${errors.join('\n')}`);
}
