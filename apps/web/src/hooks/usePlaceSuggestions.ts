import { useEffect, useState } from 'react';
import type { PlaceSuggestion } from '@smartroute/core/types';
import { api, ApiError } from '../lib/api';
import { suggestCache } from '../lib/place-suggest-cache';
import { useDebouncedValue } from './useDebouncedValue';

export const MIN_CHARS = 2;
export const DEBOUNCE_MS = 300;

export type SuggestStatus = 'idle' | 'loading' | 'done' | 'error';

/**
 * Yazdıqca təkliflər: ≥2 simvol, 300 ms debounce, əvvəlki sorğunun ləğvi (AbortController),
 * brauzer keşi. `active=false` olduqda sorğu göndərilmir.
 */
export function usePlaceSuggestions(text: string, active: boolean) {
  const q = useDebouncedValue(text.trim(), DEBOUNCE_MS);
  const typing = text.trim() !== q; // debounce gözləyir
  const [state, setState] = useState<{
    status: SuggestStatus;
    results: PlaceSuggestion[];
    error: string | null;
    forQuery: string;
  }>({ status: 'idle', results: [], error: null, forQuery: '' });

  useEffect(() => {
    if (!active || q.length < MIN_CHARS) {
      setState({ status: 'idle', results: [], error: null, forQuery: '' });
      return;
    }
    const cached = suggestCache.get(q);
    if (cached) {
      setState({ status: 'done', results: cached, error: null, forQuery: q });
      return;
    }
    const ctrl = new AbortController();
    setState((s) => ({ ...s, status: 'loading', error: null }));
    api
      .suggest(q, ctrl.signal)
      .then((results) => {
        suggestCache.set(q, results);
        setState({ status: 'done', results, error: null, forQuery: q });
      })
      .catch((e: unknown) => {
        if (e instanceof DOMException && e.name === 'AbortError') return;
        setState({
          status: 'error',
          results: [],
          error: e instanceof ApiError ? e.message : 'Axtarış alınmadı.',
          forQuery: q,
        });
      });
    return () => ctrl.abort();
  }, [q, active]);

  const tooShort = text.trim().length < MIN_CHARS;
  return {
    ...state,
    loading: !tooShort && (typing || state.status === 'loading'),
    tooShort,
  };
}
