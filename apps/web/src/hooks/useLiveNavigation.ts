import { buildNavPath, computeGuidance, haversineM, splitPathAt, type Guidance } from '@smartroute/core';
import type { Itinerary, LatLon } from '@smartroute/core/types';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

export interface UserFix extends LatLon {
  accuracy: number | null;
  heading: number | null;
  at: number;
}

export type NavError = 'unsupported' | 'insecure' | 'denied' | 'unavailable' | 'timeout' | null;

const ERROR_TEXT: Record<Exclude<NavError, null>, string> = {
  unsupported: 'Bu brauzer GPS-i dəstəkləmir.',
  insecure: 'Canlı naviqasiya yalnız təhlükəsiz (HTTPS) bağlantıda işləyir.',
  denied: 'Yer məlumatına icazə verilməyib. Brauzer parametrlərindən icazə verib yenidən cəhd edin.',
  unavailable: 'GPS siqnalı alınmır. Açıq yerə çıxın və yenidən cəhd edin.',
  timeout: 'GPS cavab vermir. Bir az sonra yenidən cəhd edin.',
};
export const navErrorText = (e: NavError) => (e ? ERROR_TEXT[e] : null);

const LOW_ACCURACY_M = 50;
/** Ardıcıl neçə GPS ölçməsi marşrutdan kənar olarsa xəbərdarlıq verilir (tək səhv ölçmə yalan həyəcan yaratmasın). */
const OFF_ROUTE_FIXES = 3;

/**
 * Canlı naviqasiya. Yalnız istifadəçi "Naviqasiyaya başla" düyməsinə basıb brauzerin icazə sorğusunu qəbul etdikdə
 * watchPosition başlayır; dayandırılanda clearWatch çağırılır. Avtobusun yeri heç vaxt təxmin edilib göstərilmir —
 * yalnız telefonun öz GPS mövqeyi istifadə olunur.
 */
export function useLiveNavigation(itinerary: Itinerary | null) {
  const [active, setActive] = useState(false);
  const [fix, setFix] = useState<UserFix | null>(null);
  const [error, setError] = useState<NavError>(null);
  const [follow, setFollow] = useState(true);
  const [offRoute, setOffRoute] = useState(false);
  const [saver, setSaver] = useState(false); // fon rejimində enerjiyə qənaət
  const watchId = useRef<number | null>(null);
  const hint = useRef<number | undefined>(undefined);
  const offCount = useRef(0);
  const last = useRef<UserFix | null>(null);

  const path = useMemo(() => (itinerary ? buildNavPath(itinerary) : null), [itinerary]);

  const clear = useCallback(() => {
    if (watchId.current !== null) {
      navigator.geolocation.clearWatch(watchId.current);
      watchId.current = null;
    }
  }, []);

  const guidance: Guidance | null = useMemo(
    () => (active && itinerary && path && fix ? computeGuidance(itinerary, path, fix, hint.current) : null),
    [active, itinerary, path, fix],
  );

  // irəliləyiş və marşrutdan çıxma sayğacı
  useEffect(() => {
    if (!guidance) return;
    hint.current = guidance.progressM;
    offCount.current = guidance.offRoute ? offCount.current + 1 : 0;
    setOffRoute(offCount.current >= OFF_ROUTE_FIXES);
  }, [guidance]);

  // GPS izləməsi: aktivdirsə və (səhifə görünürsə yüksək, gizlidirsə aşağı dəqiqlik)
  useEffect(() => {
    if (!active) return;
    if (!('geolocation' in navigator)) {
      setError('unsupported');
      setActive(false);
      return;
    }
    const id = navigator.geolocation.watchPosition(
      (p) => {
        const cur: UserFix = {
          lat: p.coords.latitude,
          lon: p.coords.longitude,
          accuracy: Number.isFinite(p.coords.accuracy) ? p.coords.accuracy : null,
          heading: p.coords.heading !== null && Number.isFinite(p.coords.heading) ? p.coords.heading : null,
          at: p.timestamp,
        };
        const prev = last.current;
        if (cur.heading === null && prev && haversineM(prev, cur) > 5) {
          const dy = cur.lat - prev.lat;
          const dx = (cur.lon - prev.lon) * Math.cos((cur.lat * Math.PI) / 180);
          cur.heading = (Math.atan2(dx, dy) * 180) / Math.PI;
          if (cur.heading < 0) cur.heading += 360;
        } else if (cur.heading === null && prev) {
          cur.heading = prev.heading;
        }
        last.current = cur;
        setError(null);
        setFix(cur);
      },
      (e) => {
        setError(e.code === e.PERMISSION_DENIED ? 'denied' : e.code === e.TIMEOUT ? 'timeout' : 'unavailable');
        if (e.code === e.PERMISSION_DENIED) setActive(false);
      },
      { enableHighAccuracy: !saver, maximumAge: saver ? 15_000 : 2_000, timeout: 20_000 },
    );
    watchId.current = id;
    return () => {
      navigator.geolocation.clearWatch(id);
      if (watchId.current === id) watchId.current = null;
    };
  }, [active, saver]);

  // enerjiyə qənaət: səhifə arxa plana keçəndə dəqiqliyi azaldır
  useEffect(() => {
    if (!active) return;
    const onVis = () => setSaver(document.visibilityState === 'hidden');
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, [active]);

  const start = useCallback(() => {
    if (!('geolocation' in navigator)) return setError('unsupported');
    if (!window.isSecureContext) return setError('insecure');
    hint.current = undefined;
    offCount.current = 0;
    last.current = null;
    setFix(null);
    setOffRoute(false);
    setError(null);
    setFollow(true);
    setActive(true);
  }, []);

  const stop = useCallback(() => {
    clear();
    setActive(false);
    setFix(null);
    setOffRoute(false);
    setSaver(false);
    hint.current = undefined;
    offCount.current = 0;
    last.current = null;
  }, [clear]);

  // marşrut dəyişəndə naviqasiya dayandırılır
  useEffect(() => {
    if (!itinerary) stop();
  }, [itinerary, stop]);
  useEffect(() => clear, [clear]);

  const split = useMemo(
    () => (path && guidance ? splitPathAt(path, guidance.progressM) : null),
    [path, guidance],
  );

  return {
    active,
    fix,
    guidance,
    split,
    error,
    follow,
    setFollow,
    offRoute,
    saver,
    lowAccuracy: !!fix && fix.accuracy !== null && fix.accuracy > LOW_ACCURACY_M,
    waiting: active && !fix,
    start,
    stop,
    dismissOffRoute: () => {
      offCount.current = 0;
      setOffRoute(false);
    },
  };
}
