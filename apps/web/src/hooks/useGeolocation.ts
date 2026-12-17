import { useCallback, useState } from 'react';

export interface GeoPosition {
  lat: number;
  lon: number;
  /** metrlə; brauzer verməyibsə null */
  accuracy: number | null;
}

export type GeoStatus = 'idle' | 'loading' | 'error';

/** Telefonun/brauzerin GPS-i ilə cari yeri müəyyən edir (istifadəçi icazə verəndən sonra). */
export function useGeolocation() {
  const [status, setStatus] = useState<GeoStatus>('idle');
  const [error, setError] = useState<string | null>(null);

  const locate = useCallback(
    () =>
      new Promise<GeoPosition>((resolve, reject) => {
        if (!('geolocation' in navigator)) {
          const msg = 'Bu brauzer GPS-i dəstəkləmir.';
          setStatus('error');
          setError(msg);
          reject(new Error(msg));
          return;
        }
        setStatus('loading');
        setError(null);
        navigator.geolocation.getCurrentPosition(
          (p) => {
            setStatus('idle');
            resolve({
              lat: p.coords.latitude,
              lon: p.coords.longitude,
              accuracy: Number.isFinite(p.coords.accuracy) ? p.coords.accuracy : null,
            });
          },
          (e) => {
            const msg =
              e.code === e.PERMISSION_DENIED
                ? 'Yer məlumatına icazə verilməyib. Brauzer parametrlərindən icazə verin.'
                : 'Hazırkı yeri müəyyən etmək mümkün olmadı.';
            setStatus('error');
            setError(msg);
            reject(new Error(msg));
          },
          { enableHighAccuracy: true, timeout: 10_000, maximumAge: 5_000 },
        );
      }),
    [],
  );

  return { locate, status, error };
}
