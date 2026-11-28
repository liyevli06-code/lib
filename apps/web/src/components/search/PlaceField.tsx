import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import type { PlaceSuggestion } from '@smartroute/core/types';
import { MIN_CHARS, usePlaceSuggestions } from '../../hooks/usePlaceSuggestions';
import type { Place } from '../../hooks/usePlanner';
import { shortAddress } from '../../lib/format';
import { addRecent, clearRecent, loadRecent } from '../../lib/recent-places';
import { Icon } from '../ui/Icon';
import { SuggestionList, type Option } from './SuggestionList';

interface Props {
  label: string;
  placeholder: string;
  place: Place | null;
  onChange: (place: Place | null) => void;
  onLocate?: () => void;
  locating?: boolean;
  onPickOnMap: () => void;
  picking: boolean;
}

const toPlace = (s: PlaceSuggestion): Place => ({
  lat: s.lat,
  lon: s.lon,
  name: s.address ? `${s.name}, ${s.address}` : s.name,
});

/**
 * Google Maps tipli ünvan sahəsi (combobox): yazdıqca təkliflər, klaviatura (↑ ↓ Enter Esc),
 * son axtarışlar, "Hazırkı yerim", GPS və xəritədən seçim.
 */
export function PlaceField({
  label,
  placeholder,
  place,
  onChange,
  onLocate,
  locating,
  onPickOnMap,
  picking,
}: Props) {
  const uid = useId();
  const listId = `${uid}-list`;
  const [text, setText] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [recent, setRecent] = useState<PlaceSuggestion[]>([]);
  const wrap = useRef<HTMLDivElement>(null);

  // Seçilmiş yer xaricdən dəyişəndə (GPS, xəritə, saxlanılan marşrut) mətni yenilə
  useEffect(() => {
    setText(place ? shortAddress(place.name) : '');
  }, [place]);

  const selected = place !== null && text === shortAddress(place.name);
  const sug = usePlaceSuggestions(text, open && !selected);
  const emptyInput = text.trim().length === 0;

  const options: Option[] = useMemo(() => {
    const out: Option[] = [];
    if (onLocate && emptyInput) out.push({ kind: 'locate' });
    if (emptyInput) {
      recent.forEach((s) => out.push({ kind: 'place', suggestion: s, recent: true }));
    } else if (!sug.tooShort && sug.forQuery === text.trim()) {
      sug.results.forEach((s) => out.push({ kind: 'place', suggestion: s, recent: false }));
    }
    return out;
  }, [onLocate, emptyInput, recent, sug.tooShort, sug.forQuery, sug.results, text]);

  useEffect(() => setActive(options.length > 0 ? 0 : -1), [options]);

  // Kənar klik: siyahını bağla
  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => {
      if (wrap.current && !wrap.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, [open]);

  const pick = (o: Option) => {
    if (o.kind === 'locate') {
      onLocate?.();
    } else {
      onChange(toPlace(o.suggestion));
      setRecent(addRecent(o.suggestion));
    }
    setOpen(false);
  };

  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setOpen(true);
      if (options.length > 0) setActive((i) => (i + 1) % options.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setOpen(true);
      if (options.length > 0) setActive((i) => (i <= 0 ? options.length - 1 : i - 1));
    } else if (e.key === 'Enter') {
      if (open && options[active]) {
        e.preventDefault(); // xarici formun göndərilməsinin qarşısını alır
        pick(options[active]);
      }
    } else if (e.key === 'Escape') {
      if (open) {
        e.preventDefault();
        setOpen(false);
      }
    } else if (e.key === 'Tab') {
      setOpen(false);
    }
  };

  const showList = open && !selected;
  const trimmed = text.trim();
  const hint = trimmed.length > 0 && sug.tooShort ? `Ən azı ${MIN_CHARS} hərf yazın.` : null;
  const showingRecent = emptyInput;
  const settled = !sug.loading && sug.status === 'done' && sug.forQuery === trimmed;
  const isEmpty = !emptyInput && !sug.tooShort && settled && sug.results.length === 0;
  const activeId = showList && active >= 0 && options[active] ? `${listId}-${active}` : undefined;

  return (
    <div className="field" ref={wrap}>
      <label className="field__label" htmlFor={`${uid}-input`}>
        {label}
      </label>
      <div className="field__row">
        <div className="field__box">
          <input
            id={`${uid}-input`}
            className="field__input"
            value={text}
            placeholder={placeholder}
            role="combobox"
            aria-expanded={showList}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={activeId}
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="search"
            onFocus={() => {
              setRecent(loadRecent());
              setOpen(true);
            }}
            onChange={(e) => {
              setText(e.target.value);
              setOpen(true);
              if (place) onChange(null);
            }}
            onKeyDown={onKey}
          />
          {sug.loading && showList && <span className="spinner field__spin" aria-hidden="true" />}
          {text && !(sug.loading && showList) && (
            <button
              type="button"
              className="field__clear"
              aria-label="Təmizlə"
              onClick={() => {
                setText('');
                onChange(null);
                setOpen(true);
              }}
            >
              <Icon name="close" size={16} />
            </button>
          )}
        </div>
        {onLocate && (
          <button
            type="button"
            className="icon-btn"
            onClick={onLocate}
            aria-label="Hazırkı yerimi istifadə et (GPS)"
            title="Hazırkı yerim (GPS)"
            disabled={locating}
          >
            <Icon name="gps" />
          </button>
        )}
        <button
          type="button"
          className={`icon-btn ${picking ? 'icon-btn--active' : ''}`}
          onClick={onPickOnMap}
          aria-label="Xəritədən seç"
          aria-pressed={picking}
          title="Xəritədən seç"
        >
          <Icon name="pin" />
        </button>
      </div>

      {showList && (
        <SuggestionList
          listId={listId}
          options={options}
          activeIndex={active}
          query={trimmed}
          loading={sug.loading && options.length === 0}
          error={sug.status === 'error' ? sug.error : null}
          empty={isEmpty}
          hint={hint}
          locating={!!locating}
          showingRecent={showingRecent}
          onPick={pick}
          onHover={setActive}
          onClearRecent={() => {
            clearRecent();
            setRecent([]);
          }}
        />
      )}
    </div>
  );
}
