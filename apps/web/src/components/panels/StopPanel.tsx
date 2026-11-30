import { useEffect, useState } from 'react';
import { api, type StopDetail } from '../../lib/api';
import { stopName } from '../../lib/format';
import { Icon } from '../ui/Icon';
import { Notice } from '../ui/Notice';

interface Props {
  stopId: string;
  favorite: boolean;
  onToggleFav: (s: StopDetail['stop']) => void;
  onClose: () => void;
  onRouteFrom: (s: StopDetail['stop']) => void;
  onOpenRoute: (routeId: string) => void;
}

export function StopPanel({ stopId, favorite, onToggleFav, onClose, onRouteFrom, onOpenRoute }: Props) {
  const [data, setData] = useState<StopDetail | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    setData(null);
    setErr(null);
    api
      .stopDetail(stopId)
      .then((d) => alive && setData(d))
      .catch((e: Error) => alive && setErr(e.message));
    return () => {
      alive = false;
    };
  }, [stopId]);

  return (
    <section className="spanel" aria-label="Dayanacaq məlumatı">
      <header className="spanel__head">
        <div>
          <p className="eyebrow">Dayanacaq</p>
          <h2 className="spanel__title">{data ? stopName(data.stop.name) : 'Yüklənir…'}</h2>
          {data && (
            <p className="muted spanel__coords">
              {data.stop.lat.toFixed(5)}, {data.stop.lon.toFixed(5)}
            </p>
          )}
        </div>
        <div className="spanel__btns">
          {data && (
            <button
              type="button"
              className={`icon-btn ${favorite ? 'icon-btn--active' : ''}`}
              aria-pressed={favorite}
              aria-label={favorite ? 'Sevimlilərdən çıxar' : 'Sevimlilərə əlavə et'}
              onClick={() => onToggleFav(data.stop)}
            >
              <Icon name="star" />
            </button>
          )}
          <button type="button" className="icon-btn" aria-label="Bağla" onClick={onClose}>
            <Icon name="close" />
          </button>
        </div>
      </header>

      {err && <Notice tone="error">{err}</Notice>}
      {!data && !err && <div className="skeleton" aria-busy="true" />}

      {data && (
        <>
          <button type="button" className="btn btn--primary btn--block" onClick={() => onRouteFrom(data.stop)}>
            Bu dayanacaqdan marşrut qur
          </button>

          <h3 className="spanel__h">Canlı gəlişlər</h3>
          {data.arrivals.realtime.available ? (
            <p className="muted">Canlı məlumat mövcuddur.</p>
          ) : (
            <Notice tone="warn" title="Gəliş vaxtı haqqında məlumat yoxdur">
              {data.arrivals.realtime.reason ?? 'Real vaxt mənbəyi qoşulmayıb.'} Təxmini gəliş vaxtı uydurulmur.
            </Notice>
          )}

          <h3 className="spanel__h">Planlaşdırılmış cədvəl</h3>
          {!data.arrivals.scheduleAvailable && (
            <p className="muted">Bu dayanacaq üçün cədvəl məlumatı yoxdur.</p>
          )}
          <ul className="srow-list">
            {data.routes.map((r) => {
              const sch = data.arrivals.scheduled.find((x) => x.routeId === r.id);
              return (
              <li key={r.id} className="srow">
                <button type="button" className="route-badge" onClick={() => onOpenRoute(r.id)} aria-label={`${r.ref} nömrəli marşrut`}>
                  {r.ref}
                </button>
                <div className="srow__body">
                  <p className="srow__dir">
                    {r.isTerminal ? 'Son dayanacaq' : <>→ {r.terminalStop}</>}
                  </p>
                  {sch?.nextPasses && sch.nextPasses.length > 0 && !r.isTerminal ? (
                    <p className="srow__sched">
                      Planlaşdırılmış: <b>{sch.nextPasses.join(' · ')}</b>{' '}
                      <span className="flag flag--estimate" title="Cədvəldəki çıxış saatına yol vaxtı əlavə edilib">təxmini</span>
                      {sch.timetableSource && (
                        <>
                          {' '}
                          <a href={sch.timetableSource} target="_blank" rel="noreferrer">mənbə</a>
                        </>
                      )}
                    </p>
                  ) : (
                    <p className="muted srow__meta">Planlaşdırılmış vaxt: məlumat yoxdur</p>
                  )}
                  <p className="muted srow__meta">
                    {r.nextStop ? `Növbəti: ${r.nextStop}` : 'Bu dayanacaqdan sonra yol yoxdur'}
                    {' · '}
                    {r.intervalMin !== null ? `interval ≈ ${r.intervalMin} dəq` : 'interval: məlumat yoxdur'}
                    {r.openingHours ? ` · ${r.openingHours}` : ''}
                  </p>
                </div>
              </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}
