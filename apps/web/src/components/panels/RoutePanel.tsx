import type { Stop } from '@smartroute/core/types';
import { useEffect, useState } from 'react';
import { api, type RouteWithStops } from '../../lib/api';
import { stopName } from '../../lib/format';
import { Icon } from '../ui/Icon';
import { Notice } from '../ui/Notice';

interface Props {
  routeId: string;
  onLoaded: (r: RouteWithStops | null) => void;
  onClose: () => void;
  onStop: (s: Stop) => void;
}

export function RoutePanel({ routeId, onLoaded, onClose, onStop }: Props) {
  const [route, setRoute] = useState<RouteWithStops | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    setRoute(null);
    setErr(null);
    api
      .routeDetail(routeId)
      .then((r) => {
        if (!alive) return;
        setRoute(r);
        onLoaded(r);
      })
      .catch((e: Error) => alive && setErr(e.message));
    return () => {
      alive = false;
      onLoaded(null);
    };
  }, [routeId, onLoaded]);

  return (
    <section className="spanel" aria-label="Marşrut məlumatı">
      <header className="spanel__head">
        <div>
          <p className="eyebrow">Marşrut</p>
          <h2 className="spanel__title">
            {route ? <span className="route-badge route-badge--lg">{route.ref}</span> : 'Yüklənir…'}
          </h2>
          {route && (
            <p className="muted">
              {route.from ?? 'məlumat yoxdur'} → {route.to ?? 'məlumat yoxdur'}
            </p>
          )}
        </div>
        <button type="button" className="icon-btn" aria-label="Bağla" onClick={onClose}>
          <Icon name="close" />
        </button>
      </header>
      {err && <Notice tone="error">{err}</Notice>}
      {route && (
        <>
          <p className="muted">
            Interval: {route.schedule.intervalMin !== null ? `≈ ${route.schedule.intervalMin} dəq` : 'məlumat yoxdur'} · İş
            saatları: {route.schedule.openingHours ?? 'məlumat yoxdur'} · Haqq:{' '}
            {route.fareAzn !== null ? `${route.fareAzn.toFixed(2)} AZN` : 'məlumat yoxdur'}
          </p>
          <h3 className="spanel__h">Dayanacaqlar ({route.stops.length})</h3>
          <ol className="rstops">
            {route.stops.map((s, i) => (
              <li key={`${s.id}-${i}`}>
                <button type="button" onClick={() => onStop(s)}>
                  <span className="rstops__n">{i + 1}</span>
                  {stopName(s.name)}
                </button>
              </li>
            ))}
          </ol>
        </>
      )}
    </section>
  );
}
