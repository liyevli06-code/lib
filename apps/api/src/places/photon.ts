import type { PlaceSuggestion } from '@smartroute/core';
import { CATEGORY_LABEL, classify } from './categories';
import { BAKU_BOUNDS, inBaku, type SuggestProvider, type SuggestQuery } from './types';

interface PhotonProps {
  name?: string;
  street?: string;
  housenumber?: string;
  district?: string;
  locality?: string;
  city?: string;
  county?: string;
  state?: string;
  osm_id?: number;
  osm_type?: string;
  osm_key?: string;
  osm_value?: string;
}

interface PhotonFeature {
  geometry?: { coordinates?: [number, number] };
  properties?: PhotonProps;
}

export function addressOf(p: PhotonProps, name: string): string {
  const street = p.street ? `${p.street}${p.housenumber ? ' ' + p.housenumber : ''}` : null;
  const parts = [street, p.district ?? p.locality, p.city ?? p.county ?? p.state].filter(
    (x): x is string => !!x && x !== name,
  );
  return [...new Set(parts)].join(', ');
}

export function featureToSuggestion(f: PhotonFeature): PlaceSuggestion | null {
  const c = f.geometry?.coordinates;
  const p = f.properties;
  if (!c || !p) return null;
  const [lon, lat] = c;
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || !inBaku(lat, lon)) return null;
  const name = p.name ?? (p.street ? `${p.street}${p.housenumber ? ' ' + p.housenumber : ''}` : null);
  if (!name) return null;
  const category = classify(p.osm_key, p.osm_value);
  return {
    id: `${p.osm_type ?? 'x'}${p.osm_id ?? `${lat.toFixed(5)},${lon.toFixed(5)}`}`,
    name,
    address: addressOf(p, name),
    category,
    categoryLabel: CATEGORY_LABEL[category],
    lat,
    lon,
  };
}

/**
 * Photon (Komoot) — OSM üzərində, "yazdıqca axtarış" üçün nəzərdə tutulub və koordinata görə
 * üstünlük verməyi dəstəkləyir. Ictimai server ədalətli istifadə qaydası ilə işləyir; yüksək yük üçün
 * öz Photon serverinizi göstərin (PHOTON_URL).
 */
export class PhotonProvider implements SuggestProvider {
  readonly name = 'photon';

  constructor(
    private readonly baseUrl: string,
    private readonly userAgent: string,
    private readonly fetchImpl: typeof fetch = fetch,
  ) {}

  async suggest(query: SuggestQuery, signal?: AbortSignal): Promise<PlaceSuggestion[]> {
    const params = new URLSearchParams({
      q: query.q,
      limit: String(Math.min(25, query.limit * 3)),
      lang: 'default',
      lat: String(query.lat),
      lon: String(query.lon),
      location_bias_scale: '0.4',
      bbox: BAKU_BOUNDS.join(','),
    });
    const res = await this.fetchImpl(`${this.baseUrl}/api?${params}`, {
      headers: { 'User-Agent': this.userAgent, Accept: 'application/json' },
      signal,
    });
    if (!res.ok) throw new Error(`photon ${res.status}`);
    const body = (await res.json()) as { features?: PhotonFeature[] };
    const seen = new Set<string>();
    const out: PlaceSuggestion[] = [];
    for (const f of body.features ?? []) {
      const s = featureToSuggestion(f);
      if (!s) continue;
      const key = `${s.name.toLowerCase()}|${s.lat.toFixed(3)}|${s.lon.toFixed(3)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(s);
      if (out.length >= query.limit) break;
    }
    return out;
  }

  async reverse(lat: number, lon: number, signal?: AbortSignal): Promise<string | null> {
    const params = new URLSearchParams({ lat: String(lat), lon: String(lon), lang: 'default', limit: '1' });
    const res = await this.fetchImpl(`${this.baseUrl}/reverse?${params}`, {
      headers: { 'User-Agent': this.userAgent, Accept: 'application/json' },
      signal,
    });
    if (!res.ok) throw new Error(`photon ${res.status}`);
    const body = (await res.json()) as { features?: PhotonFeature[] };
    const p = body.features?.[0]?.properties;
    if (!p) return null;
    const name = p.name ?? (p.street ? `${p.street}${p.housenumber ? ' ' + p.housenumber : ''}` : null);
    if (!name) return null;
    const addr = addressOf(p, name);
    return addr ? `${name}, ${addr}` : name;
  }
}
