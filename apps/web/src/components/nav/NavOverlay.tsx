import type { Guidance } from '@smartroute/core';
import { fmtDist } from '@smartroute/core';
import { fmtMin } from '../../lib/format';
import { navErrorText, type NavError, type UserFix } from '../../hooks/useLiveNavigation';
import { Icon } from '../ui/Icon';

interface Props {
  guidance: Guidance | null;
  fix: UserFix | null;
  waiting: boolean;
  error: NavError;
  lowAccuracy: boolean;
  offRoute: boolean;
  saver: boolean;
  follow: boolean;
  onFollow: (v: boolean) => void;
  onStop: () => void;
  onReroute: () => void;
  onDismissOffRoute: () => void;
  rerouting: boolean;
}

const PHASE_NOTE: Record<Guidance['phase'], string | null> = {
  walk_to_stop: null,
  wait_at_stop: 'Avtobusun real yeri məlum deyil — yalnız sizin GPS mövqeyiniz izlənir.',
  on_bus: 'Avtobusda mövqeyiniz telefonunuzun GPS-indən götürülür.',
  transfer_walk: null,
  walk_to_dest: null,
  arrived: null,
};

/** Naviqasiya zamanı yuxarı (təlimat) və aşağı (qalan məsafə/vaxt) panelləri. */
export function NavOverlay(p: Props) {
  const g = p.guidance;
  return (
    <>
      <div className="nav-top" role="status" aria-live="polite">
        {p.error ? (
          <p className="nav-top__msg nav-top__msg--err">{navErrorText(p.error)}</p>
        ) : p.waiting || !g ? (
          <p className="nav-top__msg">GPS mövqeyi gözlənilir…</p>
        ) : (
          <>
            <p className="nav-top__instr">{g.instruction}</p>
            {g.detail && <p className="nav-top__detail">{g.detail}</p>}
            {g.nextStopName && g.distanceToNextM !== null && g.phase === 'on_bus' && (
              <p className="nav-top__detail">
                Növbəti dayanacaq: <b>{g.nextStopName}</b> · {fmtDist(g.distanceToNextM)}
                {g.stopsLeft !== null && <> · düşməyə {g.stopsLeft} dayanacaq qalıb</>}
              </p>
            )}
            {PHASE_NOTE[g.phase] && <p className="nav-top__note">{PHASE_NOTE[g.phase]}</p>}
          </>
        )}
        {p.lowAccuracy && p.fix?.accuracy != null && (
          <p className="nav-top__warn">
            GPS dəqiqliyi aşağıdır (±{Math.round(p.fix.accuracy)} m). Binadan uzaqlaşın — göstərişlər qeyri-dəqiq ola bilər.
          </p>
        )}
        {p.saver && <p className="nav-top__warn">Ekran arxa plandadır: enerjiyə qənaət üçün GPS dəqiqliyi azaldılıb.</p>}
        {p.offRoute && (
          <div className="nav-top__off" role="alert">
            <p>Marşrutdan kənara çıxmısınız.</p>
            <div className="nav-top__off-btns">
              <button type="button" className="btn btn--primary" onClick={p.onReroute} disabled={p.rerouting}>
                {p.rerouting ? 'Hesablanır…' : 'Yeni marşrut qur'}
              </button>
              <button type="button" className="btn btn--ghost" onClick={p.onDismissOffRoute}>
                Davam et
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="nav-bottom">
        {g && (
          <>
            <div className="nav-bottom__bar" aria-hidden="true">
              <span style={{ width: `${Math.round(g.progress * 100)}%` }} />
            </div>
            <div className="nav-bottom__row">
              <div>
                <p className="nav-bottom__big">≈ {fmtMin(g.remainingMin)}</p>
                <p className="nav-bottom__sub">
                  qalan · {fmtDist(g.remainingM)} · {Math.round(g.progress * 100)}% <span className="muted">(təxmini)</span>
                </p>
              </div>
              <button
                type="button"
                className={`icon-btn ${p.follow ? 'icon-btn--active' : ''}`}
                onClick={() => p.onFollow(!p.follow)}
                aria-pressed={p.follow}
                aria-label="Mövqeyimi izlə"
                title="Mövqeyimi izlə"
              >
                <Icon name="gps" />
              </button>
            </div>
          </>
        )}
        <button type="button" className="btn btn--stop btn--block" onClick={p.onStop}>
          Naviqasiyanı dayandır
        </button>
      </div>
    </>
  );
}
