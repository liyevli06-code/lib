import type { Stop, Variant } from '@smartroute/core/types';
import { useMemo } from 'react';
import type { PlannerState } from '../../hooks/usePlanner';
import { fmtMeters, fmtMin } from '../../lib/format';
import { groupItineraries } from '../../lib/groups';
import { Icon } from '../ui/Icon';
import { Notice } from '../ui/Notice';
import { ItineraryCard } from './ItineraryCard';
import { SortSelect } from './SortSelect';

interface Props {
  state: PlannerState;
  saved: boolean;
  onSort: (v: Variant) => void;
  onSelect: (id: string) => void;
  onToggleSave: () => void;
  onLeg: (index: number) => void;
  onStop: (stop: Stop) => void;
  onNavigate: () => void;
}

export function ResultsPanel({ state, saved, onSort, onSelect, onToggleSave, onLeg, onStop, onNavigate }: Props) {
  const result = state.result;
  const groups = useMemo(
    () => (result ? groupItineraries(result.itineraries, state.sort) : []),
    [result, state.sort],
  );

  if (state.status === 'idle') return null;

  if (state.status === 'loading') {
    return (
      <div className="skeletons" aria-busy="true" aria-label="Marşrut hesablanır">
        <div className="skeleton" />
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

  if (!result) return null;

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
            <SortSelect value={state.sort} onChange={onSort} />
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

          {!result.hasDirect && (
            <Notice tone="warn" title="Birbaşa marşrut yoxdur">
              Bu iki nöqtə arasında avtobus dəyişmədən getmək mümkün olmadı (məlumat bazasına görə). Dəyişmə ilə
              variantlar aşağıdadır.
            </Notice>
          )}

          {groups.map((g) =>
            g.items.length === 0 ? null : (
              <section key={g.key} className="group" aria-label={g.title}>
                <h3 className="group__title">
                  {g.title} <span className="group__sub">{g.subtitle}</span>
                </h3>
                <div className="group__list">
                  {g.items.map((it) => (
                    <ItineraryCard
                      key={it.id}
                      itinerary={it}
                      selected={state.selectedId === it.id}
                      onSelect={() => onSelect(it.id)}
                      onLeg={onLeg}
                      onStop={onStop}
                      onNavigate={onNavigate}
                    />
                  ))}
                </div>
              </section>
            ),
          )}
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
