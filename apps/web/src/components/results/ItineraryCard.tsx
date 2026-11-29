import type { Itinerary, Stop } from '@smartroute/core/types';
import { busColor } from '../../lib/colors';
import { fmtFare, fmtMeters, fmtMin } from '../../lib/format';
import { rideLegs } from '../../lib/geojson';
import { VARIANT_LABEL } from '../../lib/variants';
import { DataFlag } from '../ui/DataFlag';
import { Icon } from '../ui/Icon';
import { StepList } from './StepList';

interface Props {
  itinerary: Itinerary;
  selected: boolean;
  onSelect: () => void;
  onLeg: (index: number) => void;
  onStop: (stop: Stop) => void;
  onNavigate: () => void;
}

/** "təxmini HH:MM-də çatır" — hazırkı vaxt + hesablanmış müddət. Real vaxt məlumatı olmadığı üçün həmişə təxminidir. */
function etaClock(totalMin: number): string {
  const t = new Date(Date.now() + totalMin * 60_000);
  return t.toLocaleTimeString('az-Latn-AZ', { hour: '2-digit', minute: '2-digit', hour12: false });
}

export function ItineraryCard({ itinerary: it, selected, onSelect, onLeg, onStop, onNavigate }: Props) {
  const rides = rideLegs(it);
  const direct = it.transfers === 0;
  return (
    <article className={`rcard ${selected ? 'rcard--on' : ''} ${direct ? 'rcard--direct' : ''}`}>
      <button type="button" className="rcard__head" onClick={onSelect} aria-expanded={selected}>
        <div className="rcard__chips">
          {direct && <span className="chip chip--direct">Birbaşa marşrut</span>}
          {it.tags.map((t) => (
            <span key={t} className="chip">
              {VARIANT_LABEL[t]}
            </span>
          ))}
        </div>

        <div className="rcard__main">
          <div>
            <span className="rcard__time">≈ {fmtMin(it.totalMin)}</span>
            <span className="rcard__eta">
              təxmini {etaClock(it.totalMin)}-də çatır
            </span>
          </div>
          <Icon name="chevron" className="rcard__chev" />
        </div>

        <ul className="rcard__facts" aria-label="Qısa məlumat">
          <li>
            <Icon name="bus" size={14} />
            {rides.length} avtobus
            <span className="rcard__badges">
              {rides.map((r, i) => (
                <span key={i} className="route-badge" style={{ background: busColor(i) }}>
                  {r.routeRef}
                </span>
              ))}
            </span>
          </li>
          <li>
            <Icon name="walk" size={14} />
            {fmtMeters(it.walkM)}
          </li>
          <li>{direct ? '0 dəyişmə' : `${it.transfers} dəyişmə`}</li>
          {it.fareAzn !== null && it.fareComplete && <li>{fmtFare(it.fareAzn)}</li>}
        </ul>

        <ol className="rcard__strip" aria-hidden="true">
          {it.legs.map((l, i) =>
            l.type === 'walk' ? (
              <li key={i} className="strip__walk">
                <Icon name="walk" size={13} />
              </li>
            ) : (
              <li
                key={i}
                className="strip__bus"
                style={{ background: busColor(rides.indexOf(l)) }}
              >
                {l.routeRef}
              </li>
            ),
          )}
        </ol>
        <DataFlag kind="estimate" title="Real vaxt və cədvəl məlumatı olmadığı üçün müddət təxminidir" />
      </button>

      {selected && (
        <div className="rcard__body">
          <StepList itinerary={it} onLeg={onLeg} onStop={onStop} />
          <div className="rcard__actions">
            <button type="button" className="btn btn--primary btn--block" onClick={onNavigate}>
              <Icon name="gps" size={16} /> Naviqasiyaya başla
            </button>
          </div>
        </div>
      )}
    </article>
  );
}
