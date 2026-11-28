import { useState } from 'react';
import { api, ApiError, type NearbyStop } from '../../lib/api';
import { fmtMin, stopName } from '../../lib/format';
import { useGeolocation } from '../../hooks/useGeolocation';
import { DataFlag } from '../ui/DataFlag';
import { Icon } from '../ui/Icon';
import { Notice } from '../ui/Notice';

interface Props {
  /** Başlanğıc nöqtəsi seçilibsə, yaxınlıq ondan axtarılır; yoxsa GPS işlədilir */
  center: { lat: number; lon: number } | null;
  items: NearbyStop[] | null;
  onLoaded: (items: NearbyStop[], center: { lat: number; lon: number }) => void;
  onFocusStop: (s: NearbyStop) => void;
}

export function NearbyStops({ center, items, onLoaded, onFocusStop }: Props) {
  const geo = useGeolocation();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = async (c: { lat: number; lon: number }) => {
    setBusy(true);
    setError(null);
    try {
      onLoaded(await api.nearby(c.lat, c.lon, 600), c);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Dayanacaqlar yüklənmədi.');
    } finally {
      setBusy(false);
    }
  };

  const fromGps = async () => {
    try {
      await load(await geo.locate());
    } catch {
      /* xəta mesajı useGeolocation-dadır */
    }
  };

  return (
    <div className="nearby">
      <div className="nearby__actions">
        <button type="button" className="btn btn--primary" onClick={fromGps} disabled={busy}>
          <Icon name="gps" size={16} /> Yerimə yaxın dayanacaqlar
        </button>
        {center && (
          <button type="button" className="btn btn--ghost" onClick={() => load(center)} disabled={busy}>
            Başlanğıc nöqtəsinə yaxın
          </button>
        )}
      </div>
      {(error || geo.error) && <Notice tone="error">{error ?? geo.error}</Notice>}
      {items && items.length === 0 && (
        <Notice tone="warn">600 m daxilində məlumat bazasında dayanacaq tapılmadı.</Notice>
      )}
      {items && items.length > 0 && (
        <ul className="stoplist">
          {items.map((n) => (
            <li key={n.stop.id}>
              <button type="button" className="stoplist__item" onClick={() => onFocusStop(n)}>
                <div className="stoplist__top">
                  <strong>{stopName(n.stop.name)}</strong>
                  <span className="muted">{n.distM} m</span>
                </div>
                <div className="stoplist__routes">
                  {n.routes.map((r) => (
                    <span key={r.id} className="route-badge" title={r.to ? `→ ${r.to}` : undefined}>
                      {r.ref}
                    </span>
                  ))}
                </div>
                <p className="step__meta">
                  Qrafik:{' '}
                  {n.routes.some((r) => r.intervalMin !== null || r.openingHours) ? (
                    n.routes
                      .filter((r) => r.intervalMin !== null || r.openingHours)
                      .map((r) => (
                        <span key={r.id} className="muted">
                          {r.ref}: {r.intervalMin !== null ? `hər ${fmtMin(r.intervalMin)}` : r.openingHours}{' '}
                        </span>
                      ))
                  ) : (
                    <DataFlag kind="missing" />
                  )}
                </p>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
