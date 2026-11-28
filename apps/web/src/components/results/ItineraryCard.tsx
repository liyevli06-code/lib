import type { Itinerary } from '@smartroute/core/types';
import { rideLegs } from '../../lib/geojson';
import { fmtFare, fmtMeters, fmtMin } from '../../lib/format';
import { VARIANT_LABEL } from '../../lib/variants';
import { DataFlag } from '../ui/DataFlag';
import { Icon } from '../ui/Icon';
import { StepList } from './StepList';

interface Props {
  itinerary: Itinerary;
  selected: boolean;
  onSelect: () => void;
}

export function ItineraryCard({ itinerary: it, selected, onSelect }: Props) {
  const rides = rideLegs(it);
  return (
    <article className={`card ${selected ? 'card--selected' : ''}`}>
      <button type="button" className="card__head" onClick={onSelect} aria-expanded={selected}>
        <div className="card__tags">
          {it.tags.map((t) => (
            <span key={t} className="chip">
              {VARIANT_LABEL[t]}
            </span>
          ))}
        </div>

        <div className="card__main">
          <div className="card__time">
            <span className="card__time-num">≈ {fmtMin(it.totalMin)}</span>
            <DataFlag kind="estimate" />
          </div>
          <div className="card__buses" aria-label="Avtobuslar">
            {rides.map((r, i) => (
              <span key={i} className="card__bus-wrap">
                {i > 0 && <Icon name="arrow" size={14} className="muted" />}
                <span className="route-badge">{r.routeRef}</span>
              </span>
            ))}
          </div>
        </div>

        <dl className="card__stats">
          <div>
            <dt>Piyada</dt>
            <dd>{fmtMeters(it.walkM)}</dd>
          </div>
          <div>
            <dt>Dəyişmə</dt>
            <dd>{it.transfers === 0 ? 'yoxdur' : it.transfers}</dd>
          </div>
          <div>
            <dt>Haqq</dt>
            <dd>{it.fareAzn !== null ? fmtFare(it.fareAzn) : <DataFlag kind="missing" />}</dd>
          </div>
        </dl>
        <Icon name="chevron" className="card__chev" />
      </button>

      {selected && (
        <div className="card__body">
          <StepList itinerary={it} />
        </div>
      )}
    </article>
  );
}
