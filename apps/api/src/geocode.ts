export interface GeoResult {
  name: string;
  lat: number;
  lon: number;
  kind: string | null;
}

interface NominatimItem {
  display_name: string;
  name?: string;
  lat: string;
  lon: string;
  type?: string;
}

const MIN_INTERVAL_MS = 1100; // Nominatim siyasəti: saniyədə maksimum 1 sorğu
const TTL_MS = 24 * 60 * 60 * 1000;
const MAX_CACHE = 2000;

/**
 * Nominatim proksisi: keş + sıraya salma (1 sorğu/saniyə) + identifikasiya edən User-Agent.
 * Qeyd: ictimai Nominatim real yüklənmə üçün nəzərdə tutulmayıb. İstehsalda GEOCODER_URL ilə
 * öz Nominatim/Photon serverinizi göstərin.
 */
export class Geocoder {
  private cache = new Map<string, { at: number; value: unknown }>();
  private chain: Promise<unknown> = Promise.resolve();
  private lastCall = 0;

  constructor(
    private readonly baseUrl: string,
    private readonly userAgent: string,
    private readonly fetchImpl: typeof fetch = fetch,
  ) {}

  async search(q: string): Promise<GeoResult[]> {
    const params = new URLSearchParams({
      q: `${q}`,
      format: 'jsonv2',
      limit: '6',
      countrycodes: 'az',
      'accept-language': 'az',
      viewbox: '49.4,40.6,50.3,40.2',
      bounded: '1',
    });
    const items = await this.cached<NominatimItem[]>(`s:${q.toLowerCase()}`, `/search?${params}`);
    return items.map((i) => ({
      name: i.display_name,
      lat: Number(i.lat),
      lon: Number(i.lon),
      kind: i.type ?? null,
    }));
  }

  async reverse(lat: number, lon: number): Promise<string | null> {
    const params = new URLSearchParams({
      lat: lat.toFixed(5),
      lon: lon.toFixed(5),
      format: 'jsonv2',
      zoom: '18',
      'accept-language': 'az',
    });
    const item = await this.cached<{ display_name?: string }>(
      `r:${lat.toFixed(4)},${lon.toFixed(4)}`,
      `/reverse?${params}`,
    );
    return item.display_name ?? null;
  }

  private async cached<T>(key: string, path: string): Promise<T> {
    const hit = this.cache.get(key);
    if (hit && Date.now() - hit.at < TTL_MS) return hit.value as T;
    const value = await this.enqueue<T>(path);
    if (this.cache.size >= MAX_CACHE) {
      const first = this.cache.keys().next().value;
      if (first !== undefined) this.cache.delete(first);
    }
    this.cache.set(key, { at: Date.now(), value });
    return value;
  }

  private enqueue<T>(path: string): Promise<T> {
    const run = async (): Promise<T> => {
      const wait = this.lastCall + MIN_INTERVAL_MS - Date.now();
      if (wait > 0) await new Promise((r) => setTimeout(r, wait));
      this.lastCall = Date.now();
      const res = await this.fetchImpl(`${this.baseUrl}${path}`, {
        headers: { 'User-Agent': this.userAgent, Accept: 'application/json' },
      });
      if (!res.ok) throw new Error(`geocoder ${res.status}`);
      return (await res.json()) as T;
    };
    const next = this.chain.then(run, run);
    this.chain = next.catch(() => undefined);
    return next;
  }
}
