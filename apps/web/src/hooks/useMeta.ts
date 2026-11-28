import { useEffect, useState } from 'react';
import { api, ApiError, type MetaResponse } from '../lib/api';

export type MetaState =
  | { status: 'loading' }
  | { status: 'ready'; meta: MetaResponse }
  | { status: 'unavailable'; message: string; code: string };

/** Dataset haqqında məlumat (mənbələr, əhatə, yaşı). Dataset yoxdursa bu açıq göstərilir. */
export function useMeta(): MetaState {
  const [state, setState] = useState<MetaState>({ status: 'loading' });

  useEffect(() => {
    let alive = true;
    api
      .meta()
      .then((meta) => alive && setState({ status: 'ready', meta }))
      .catch((e: unknown) => {
        if (!alive) return;
        const err = e instanceof ApiError ? e : null;
        setState({
          status: 'unavailable',
          message: err?.message ?? 'Məlumat yüklənmədi.',
          code: err?.code ?? 'unknown',
        });
      });
    return () => {
      alive = false;
    };
  }, []);

  return state;
}
