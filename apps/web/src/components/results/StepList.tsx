import type { Itinerary, Leg, Stop } from '@smartroute/core/types';
import { busColor } from '../../lib/colors';
import { fmtMeters, fmtMin, stopName } from '../../lib/format';
import { DataFlag } from '../ui/DataFlag';
import { Icon } from '../ui/Icon';

interface Props {
  itinerary: Itinerary;
  onLeg: (index: number) => void;
  onStop: (stop: Stop) => void;
}

function walkTitle(leg: Extract<Leg, { type: 'walk' }>, index: number, last: number): string {
  const dest = stopName(leg.to.name);
  if (index === 0) return `Piyada ${fmtMeters(leg.distanceM)} get → ${dest}`;
  if (index === last) return `Təyinat nöqtəsinə piyada ${fmtMeters(leg.distanceM)} get`;
  return `Dəyişmə üçün piyada ${fmtMeters(leg.distanceM)} get → ${dest}`;
}

/** Addım-addım izah. Addıma toxunanda xəritə həmin hissəyə yaxınlaşır. */
export function StepList({ itinerary, onLeg, onStop }: Props) {
  const last = itinerary.legs.length - 1;
  let rideNo = -1;
  return (
    <ol className="steps" aria-label="Addım-addım marşrut">
      {itinerary.legs.map((leg, i) => {
        if (leg.type === 'walk') {
          return (
            <li key={i} className="step">
              <span className="step__dot step__dot--walk" aria-hidden="true">
                <Icon name="walk" size={14} />
              </span>
              <button type="button" className="step__main" onClick={() => onLeg(i)}>
                <span className="step__title">{walkTitle(leg, i, last)}</span>
                <span className="step__meta">
                  ≈ {fmtMin(leg.durationMin)} <DataFlag kind="estimate" title="Düz xətt məsafəsindən hesablanıb" />
                </span>
              </button>
            </li>
          );
        }
        rideNo += 1;
        const color = busColor(rideNo);
        const next = itinerary.legs.slice(i + 1).find((l) => l.type === 'ride');
        const between = leg.stops.slice(1, -1);
        return (
          <li key={i} className="step">
            <span className="step__dot" style={{ background: color }} aria-hidden="true">
              <Icon name="bus" size={14} />
            </span>
            <div className="step__main step__main--col">
              <button type="button" className="step__head" onClick={() => onLeg(i)}>
                <span className="step__title">
                  <span className="route-badge" style={{ background: color }}>
                    {leg.routeRef}
                  </span>{' '}
                  nömrəli avtobusa min
                </span>
                <span className="step__line">
                  <b>Min:</b> {stopName(leg.boardStop.name)}
                </span>
              </button>
              <p className="step__meta">
                Gözləmə ≈ {fmtMin(leg.waitMin)}{' '}
                {leg.waitAssumed ? (
                  <DataFlag kind="estimate" title="Cədvəl/interval məlumatı olmadığı üçün qəbul edilmiş dəyər">
                    təxmini, cədvəl yoxdur
                  </DataFlag>
                ) : (
                  <span className="muted">(intervala görə orta)</span>
                )}
              </p>
              <p className="step__line">
                <b>{leg.stopsCount}</b> dayanacaq · ≈ {fmtMin(leg.rideMin)} <DataFlag kind="estimate" />
              </p>
              {between.length > 0 && (
                <details className="step__stops">
                  <summary>Aralıq dayanacaqlar ({between.length})</summary>
                  <ul>
                    {between.map((s) => (
                      <li key={s.id}>
                        <button type="button" onClick={() => onStop(s)}>
                          {stopName(s.name)}
                        </button>
                      </li>
                    ))}
                  </ul>
                </details>
              )}
              <p className="step__line">
                <b>Düş:</b>{' '}
                <button type="button" className="linkish" onClick={() => onStop(leg.alightStop)}>
                  {stopName(leg.alightStop.name)}
                </button>
                {next && <span className="step__transfer"> — burada avtobus dəyiş</span>}
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
