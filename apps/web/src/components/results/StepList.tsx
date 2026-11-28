import type { Itinerary, Leg } from '@smartroute/core/types';
import { fmtMeters, fmtMin, stopName } from '../../lib/format';
import { DataFlag } from '../ui/DataFlag';
import { Icon } from '../ui/Icon';

interface Props {
  itinerary: Itinerary;
}

function walkTitle(leg: Extract<Leg, { type: 'walk' }>, index: number, last: number): string {
  const dest = stopName(leg.to.name);
  if (index === 0) return `Piyada ${fmtMeters(leg.distanceM)} get → ${dest} dayanacağı`;
  if (index === last) return `Dayanacaqdan təyinat nöqtəsinə piyada ${fmtMeters(leg.distanceM)} get`;
  return `Dəyişmə üçün piyada ${fmtMeters(leg.distanceM)} get → ${dest} dayanacağı`;
}

/** Marşrutun addım-addım izahı. */
export function StepList({ itinerary }: Props) {
  const last = itinerary.legs.length - 1;
  return (
    <ol className="steps">
      {itinerary.legs.map((leg, i) => {
        if (leg.type === 'walk') {
          return (
            <li key={i} className="step step--walk">
              <span className="step__icon">
                <Icon name="walk" size={16} />
              </span>
              <div>
                <p className="step__title">{walkTitle(leg, i, last)}</p>
                <p className="step__meta">
                  ≈ {fmtMin(leg.durationMin)} <DataFlag kind="estimate" title="Düz xətt məsafəsindən hesablanıb" />
                </p>
              </div>
            </li>
          );
        }
        const next = itinerary.legs.slice(i + 1).find((l) => l.type === 'ride');
        return (
          <li key={i} className="step step--ride">
            <span className="step__icon step__icon--bus">
              <Icon name="bus" size={16} />
            </span>
            <div>
              <p className="step__title">
                <span className="route-badge">{leg.routeRef}</span> nömrəli avtobusa min
              </p>
              <p className="step__line">
                <b>Min:</b> {stopName(leg.boardStop.name)}
              </p>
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
                <b>{leg.stopsCount}</b> dayanacaq get · ≈ {fmtMin(leg.rideMin)}{' '}
                <DataFlag kind="estimate" />
              </p>
              <p className="step__line">
                <b>Düş:</b> {stopName(leg.alightStop.name)}
                {next && <span className="step__transfer"> — burada avtobus dəyiş</span>}
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
