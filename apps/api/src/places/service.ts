import type { PlaceSuggestion } from '@smartroute/core';
import { queryVariants } from './query-variants';
import { BAKU_CENTER, type SuggestProvider } from './types';

const TTL_MS = 60 * 60 * 1000;
const MAX_CACHE = 3000;
const normalize = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ');

export interface ReverseCapable {
  reverse(lat: number, lon: number, signal?: AbortSignal): Promise<string | null>;
}

/**
 * Təkliflər: keş + eyni sorğunun təkrarının birləşdirilməsi (in-flight dedupe) + ehtiyat provayder.
 * Əsas provayder xəta verərsə və ya kiril sorğuda nəticə qaytarmazsa ehtiyat provayder işə düşür.
 */
export class PlacesService {
  private cache = new Map<string, { at: number; value: PlaceSuggestion[] }>();
  private inflight = new Map<string, Promise<PlaceSuggestion[]>>();

  constructor(
    private readonly primary: SuggestProvider,
    private readonly fallback: SuggestProvider | null,
    private readonly reverser: ReverseCapable | null,
  ) {}

  async suggest(q: string, limit = 8): Promise<PlaceSuggestion[]> {
    const key = normalize(q);
    const hit = this.cache.get(key);
    if (hit && Date.now() - hit.at < TTL_MS) return hit.value;
    const running = this.inflight.get(key);
    if (running) return running;

    const run = this.fetch(q.trim(), limit)
      .then((value) => {
        if (this.cache.size >= MAX_CACHE) {
          const first = this.cache.keys().next().value;
          if (first !== undefined) this.cache.delete(first);
        }
        this.cache.set(key, { at: Date.now(), value });
        return value;
      })
      .finally(() => this.inflight.delete(key));
    this.inflight.set(key, run);
    return run;
  }

  private async fetch(q: string, limit: number): Promise<PlaceSuggestion[]> {
    const base = { limit, ...BAKU_CENTER };
    let primaryError: unknown = null;
    let results: PlaceSuggestion[] = [];

    // 1) olduğu kimi, 2) azərbaycanca variantlar (məs. Baku Business University → Bakı Biznes Universiteti)
    for (const text of [q, ...queryVariants(q)]) {
      try {
        results = await this.primary.suggest({ ...base, q: text });
        primaryError = null;
      } catch (e) {
        primaryError = e;
        break;
      }
      if (results.length > 0) break;
    }

    // 3) hələ də boşdursa (və ya xəta varsa) çoxdilli ehtiyat: Nominatim bütün dillərdəki adları axtarır
    if (this.fallback && (primaryError !== null || (results.length === 0 && q.length >= 3))) {
      try {
        results = await this.fallback.suggest({ ...base, q });
        primaryError = null;
      } catch (e) {
        if (primaryError === null) primaryError = e;
      }
    }
    if (primaryError !== null && results.length === 0) throw primaryError;
    return results;
  }

  async reverse(lat: number, lon: number): Promise<string | null> {
    if (!this.reverser) return null;
    try {
      return await this.reverser.reverse(lat, lon);
    } catch {
      return null;
    }
  }
}
