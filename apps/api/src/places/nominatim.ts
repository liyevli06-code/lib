import type { PlaceSuggestion } from '@smartroute/core';
import { CATEGORY_LABEL, classify } from './categories';
import { BAKU_BOUNDS, inBaku, type SuggestProvider, type SuggestQuery } from './types';

interface NominatimItem {
  osm_type?: string;
  osm_id?: number;
  name?: string;
  display_name: string;
  lat: string;
  lon: string;
  category?: string;
  type?: string;
}

/**
 * Nominatim ehtiyat provayderi. Ictimai Nominatim "yazdıqca avtomatik tamamlama"nı qadağan edir,
 * ona görə bu provayder yalnız Photon nəticə verə bilmədikdə (məs. kiril yazılışı) və saniyədə
 * 1 sorğu ilə çağırılır. Yüksək yük üçün öz Nominatim serverinizi (NOMINATIM_URL) göstərin.
 */
export class NominatimProvider implements SuggestProvider {
  readonly name = 'nominatim';
  private last = 0;

  constructor(
    private readonly baseUrl: string,
    private readonly userAgent: string,
    private readonly fetchImpl: typeof fetch = fetch,
  ) {}

  async suggest(query: SuggestQuery, signal?: AbortSignal): Promise<PlaceSuggestion[]> {
    const wait = this.last + 1100 - Date.now();
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    this.last = Date.now();

    const params = new URLSearchParams({
      q: query.q,
      format: 'jsonv2',
      limit: String(query.limit),
      countrycodes: 'az',
      'accept-language': 'az',
      viewbox: `${BAKU_BOUNDS[0]},${BAKU_BOUNDS[3]},${BAKU_BOUNDS[2]},${BAKU_BOUNDS[1]}`,
      bounded: '1',
    });
    const res = await this.fetchImpl(`${this.baseUrl}/search?${params}`, {
      headers: { 'User-Agent': this.userAgent, Accept: 'application/json' },
      signal,
    });
    if (!res.ok) throw new Error(`nominatim ${res.status}`);
    const items = (await res.json()) as NominatimItem[];
    const out: PlaceSuggestion[] = [];
    for (const i of items) {
      const lat = Number(i.lat);
      const lon = Number(i.lon);
      if (!inBaku(lat, lon)) continue;
      const parts = i.display_name.split(',').map((s) => s.trim());
      const name = i.name || parts[0];
      const category = classify(i.category, i.type);
      out.push({
        id: `${i.osm_type ?? 'x'}${i.osm_id ?? `${lat},${lon}`}`,
        name,
        address: parts.filter((p) => p !== name).slice(0, 3).join(', '),
        category,
        categoryLabel: CATEGORY_LABEL[category],
        lat,
        lon,
      });
    }
    return out;
  }
}
