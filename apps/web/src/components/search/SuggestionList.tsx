import type { PlaceSuggestion } from '@smartroute/core/types';
import { Icon } from '../ui/Icon';
import { SuggestionRow } from './SuggestionRow';

export type Option =
  | { kind: 'locate' }
  | { kind: 'place'; suggestion: PlaceSuggestion; recent: boolean };

interface Props {
  listId: string;
  options: Option[];
  activeIndex: number;
  query: string;
  loading: boolean;
  error: string | null;
  /** Nəticə tapılmadı mesajı göstərilməlidir */
  empty: boolean;
  hint: string | null;
  locating: boolean;
  onPick: (o: Option) => void;
  onHover: (i: number) => void;
  onClearRecent?: () => void;
  showingRecent: boolean;
}

export function SuggestionList({
  listId,
  options,
  activeIndex,
  query,
  loading,
  error,
  empty,
  hint,
  locating,
  onPick,
  onHover,
  onClearRecent,
  showingRecent,
}: Props) {
  return (
    <div className="sugbox" data-lenis-prevent onMouseDown={(e) => e.preventDefault()}>
      {showingRecent && options.some((o) => o.kind === 'place') && (
        <div className="sugbox__head">
          <span>Son axtarılanlar</span>
          {onClearRecent && (
            <button type="button" className="linkbtn" onClick={onClearRecent}>
              Təmizlə
            </button>
          )}
        </div>
      )}
      <ul id={listId} role="listbox" className="sugbox__list">
        {options.map((o, i) =>
          o.kind === 'locate' ? (
            <li
              key="locate"
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === activeIndex}
              className={`sug ${i === activeIndex ? 'sug--active' : ''}`}
              onClick={() => onPick(o)}
              onMouseMove={() => onHover(i)}
            >
              <span className="cat cat--gps" aria-hidden="true">
                <Icon name="gps" size={18} />
              </span>
              <span className="sug__text">
                <span className="sug__name">{locating ? 'Yer müəyyən edilir…' : 'Hazırkı yerim'}</span>
                <span className="sug__addr">GPS ilə avtomatik</span>
              </span>
            </li>
          ) : (
            <SuggestionRow
              key={o.suggestion.id}
              id={`${listId}-${i}`}
              active={i === activeIndex}
              suggestion={o.suggestion}
              query={query}
              recent={o.recent}
              onPick={() => onPick(o)}
              onHover={() => onHover(i)}
            />
          ),
        )}
      </ul>
      {loading && (
        <div className="sugbox__status" role="status">
          <span className="spinner" aria-hidden="true" /> Axtarılır…
        </div>
      )}
      {!loading && error && (
        <div className="sugbox__status sugbox__status--err" role="alert">
          {error}
        </div>
      )}
      {!loading && !error && empty && (
        <div className="sugbox__status" role="status">
          “{query}” üçün Bakıda nəticə tapılmadı. Başqa cür yazın (ad, küçə, metro) və ya xəritədən seçin.
        </div>
      )}
      {hint && !loading && <div className="sugbox__status">{hint}</div>}
    </div>
  );
}
