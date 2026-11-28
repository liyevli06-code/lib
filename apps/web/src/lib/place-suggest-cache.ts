import type { PlaceSuggestion } from '@smartroute/core/types';

const MAX = 120;
const cache = new Map<string, PlaceSuggestion[]>();

const key = (q: string) => q.trim().toLowerCase().replace(/\s+/g, ' ');

/** Brauzer tərəfi keş: eyni sorğu təkrar serverə getmir (LRU, sessiya boyu). */
export const suggestCache = {
  get(q: string): PlaceSuggestion[] | undefined {
    const k = key(q);
    const v = cache.get(k);
    if (v) {
      cache.delete(k);
      cache.set(k, v);
    }
    return v;
  },
  set(q: string, value: PlaceSuggestion[]): void {
    const k = key(q);
    cache.delete(k);
    cache.set(k, value);
    if (cache.size > MAX) {
      const first = cache.keys().next().value;
      if (first !== undefined) cache.delete(first);
    }
  },
};
