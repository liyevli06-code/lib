import { useCallback, useReducer } from 'react';
import type { SearchResult, Variant } from '@smartroute/core/types';
import { api, ApiError } from '../lib/api';

export interface Place {
  lat: number;
  lon: number;
  name: string;
}

export type PlannerStatus = 'idle' | 'loading' | 'done' | 'error';

export interface PlannerState {
  from: Place | null;
  to: Place | null;
  accessibleOnly: boolean;
  status: PlannerStatus;
  result: SearchResult | null;
  error: { message: string; code: string } | null;
  activeVariant: Variant | 'all';
  selectedId: string | null;
}

type Action =
  | { type: 'setFrom'; place: Place | null }
  | { type: 'setTo'; place: Place | null }
  | { type: 'swap' }
  | { type: 'setAccessible'; value: boolean }
  | { type: 'loading' }
  | { type: 'done'; result: SearchResult }
  | { type: 'error'; message: string; code: string }
  | { type: 'variant'; variant: Variant | 'all' }
  | { type: 'select'; id: string };

const initial: PlannerState = {
  from: null,
  to: null,
  accessibleOnly: false,
  status: 'idle',
  result: null,
  error: null,
  activeVariant: 'all',
  selectedId: null,
};

function reducer(s: PlannerState, a: Action): PlannerState {
  switch (a.type) {
    case 'setFrom':
      return { ...s, from: a.place };
    case 'setTo':
      return { ...s, to: a.place };
    case 'swap':
      return { ...s, from: s.to, to: s.from };
    case 'setAccessible':
      return { ...s, accessibleOnly: a.value };
    case 'loading':
      return { ...s, status: 'loading', error: null };
    case 'done':
      return {
        ...s,
        status: 'done',
        result: a.result,
        activeVariant: 'all',
        selectedId: a.result.itineraries[0]?.id ?? null,
      };
    case 'error':
      return { ...s, status: 'error', result: null, error: { message: a.message, code: a.code } };
    case 'variant': {
      const first =
        a.variant === 'all'
          ? s.result?.itineraries[0]
          : s.result?.itineraries.find((i) => i.tags.includes(a.variant as Variant));
      return { ...s, activeVariant: a.variant, selectedId: first?.id ?? s.selectedId };
    }
    case 'select':
      return { ...s, selectedId: a.id };
  }
}

export function usePlanner() {
  const [state, dispatch] = useReducer(reducer, initial);

  const search = useCallback(
    async (override?: { from: Place; to: Place }) => {
      const from = override?.from ?? state.from;
      const to = override?.to ?? state.to;
      if (!from || !to) return;
      dispatch({ type: 'loading' });
      try {
        const result = await api.route({
          from: { lat: from.lat, lon: from.lon, name: from.name },
          to: { lat: to.lat, lon: to.lon, name: to.name },
          accessibleOnly: state.accessibleOnly,
        });
        dispatch({ type: 'done', result });
      } catch (e) {
        const err = e instanceof ApiError ? e : null;
        dispatch({
          type: 'error',
          message: err?.message ?? 'Marşrut hesablanmadı.',
          code: err?.code ?? 'unknown',
        });
      }
    },
    [state.from, state.to, state.accessibleOnly],
  );

  return { state, dispatch, search };
}
