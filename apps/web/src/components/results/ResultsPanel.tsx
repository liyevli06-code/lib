import type { Variant } from '@smartroute/core/types';
import type { PlannerState } from '../../hooks/usePlanner';
import { fmtMeters, fmtMin } from '../../lib/format';
import { Icon } from '../ui/Icon';
import { Notice } from '../ui/Notice';
import { ItineraryCard } from './ItineraryCard';
import { VariantTabs } from './VariantTabs';

interface Props {
  state: PlannerState;
  saved: boolean;
  onVariant: (v: Variant | 'all') => void;
  onSelect: (id: string) => void;
  onToggleSave: () => void;
}

export function ResultsPanel({ state, saved, onVariant, onSelect, onToggleSave }: Props) {
  if (state.status === 'idle') return null;

  if (state.status === 'loading') {
    return (
      <div className="skeletons" aria-busy="true" aria-label="Marşrut hesablanır">
        <div className="skeleton" />
        <div className="skeleton" />
      </div>
    );
  }

  if (state.status === 'error' && state.error) {
    const missing = state.error.code === 'dataset_missing';
    return (
      <Notice tone={missing ? 'warn' : 'error'} title={missing ? 'Nəqliyyat məlumatı yüklənməyib' : 'Xəta'}>
        {state.error.message}
        {missing && ' Sistem uydurma/demo marşrut göstərmir.'}
      </Notice>
    );
  }

  const result = state.result;
  if (!result) return null;

  const shown =
    state.activeVariant === 'all'
      ? result.itineraries
      : result.itineraries.filter((i) => i.tags.includes(state.activeVariant as Variant));

  return (
    <div className="results">
      {result.itineraries.length === 0 ? (
        <Notice tone="warn" title="Avtobus marşrutu tapılmadı">
          {result.notes.length > 0 ? (
            <ul className="plain-list">
              {result.notes.map((n) => (
                <li key={n}>{n}</li>
              ))}
            </ul>
          ) : (
            'Verilən məlumat bazasına görə bu iki nöqtə arasında avtobusla çatmaq mümkün olmadı.'
          )}
        </Notice>
      ) : (
        <>
          <div className="results__bar">
            <VariantTabs result={result} active={state.activeVariant} onChange={onVariant} />
            <button
              type="button"
              className={`icon-btn ${saved ? 'icon-btn--active' : ''}`}
              onClick={onToggleSave}
              aria-pressed={saved}
              aria-label={saved ? 'Yadda saxlanılanlardan çıxar' : 'Marşrutu yadda saxla'}
              title={saved ? 'Yadda saxlanılıb' : 'Yadda saxla'}
            >
              <Icon name="star" />
            </button>
          </div>
          <div className="results__list">
            {shown.map((it) => (
              <ItineraryCard
                key={it.id}
                itinerary={it}
                selected={state.selectedId === it.id}
                onSelect={() => onSelect(it.id)}
              />
            ))}
          </div>
        </>
      )}

      {result.walkOnly && (
        <p className="walkonly">
          <Icon name="walk" size={16} /> Məsafə qısadır — piyada ≈ {fmtMeters(result.walkOnly.distanceM)}, ≈{' '}
          {fmtMin(result.walkOnly.durationMin)} (təxmini).
        </p>
      )}

      {result.itineraries.length > 0 && result.notes.length > 0 && (
        <Notice tone="warn">{result.notes.join(' ')}</Notice>
      )}

      <details className="assump">
        <summary>Bu rəqəmlər necə hesablanıb?</summary>
        <ul className="plain-list">
          {result.assumptions.map((a) => (
            <li key={a}>{a}</li>
          ))}
          <li>Real vaxt avtobus məlumatı və rəsmi hərəkət cədvəli mənbəsi qoşulmayıb — vaxtlar təxminidir.</li>
        </ul>
      </details>
    </div>
  );
}
