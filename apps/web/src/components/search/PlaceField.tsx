import { useEffect, useState, type KeyboardEvent } from 'react';
import { api, ApiError, type GeoResult } from '../../lib/api';
import { shortAddress } from '../../lib/format';
import type { Place } from '../../hooks/usePlanner';
import { Icon } from '../ui/Icon';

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

/**
 * Ünvan sahəsi. Qeyd: ictimai Nominatim siyasəti yazarkən avtomatik tamamlamanı qadağan edir,
 * ona görə axtarış yalnız Enter və ya axtarış düyməsi ilə göndərilir.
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
  const [text, setText] = useState('');
  const [results, setResults] = useState<GeoResult[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setText(place ? shortAddress(place.name) : '');
    setResults(null);
  }, [place]);

  const submit = async () => {
    const q = text.trim();
    if (q.length < 3) {
      setError('Ən azı 3 simvol yazın.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const found = await api.geocode(q);
      setResults(found);
      if (found.length === 0) setError('Bu ünvan Bakı daxilində tapılmadı. Başqa cür yazın və ya xəritədən seçin.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Axtarış alınmadı.');
    } finally {
      setBusy(false);
    }
  };

  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault(); // xarici formun göndərilməsinin qarşısını alır
      void submit();
    }
  };

  return (
    <div className="field">
      <label className="field__label" htmlFor={`pf-${label}`}>
        {label}
      </label>
      <div className="field__row">
        <input
          id={`pf-${label}`}
          className="field__input"
          value={text}
          placeholder={placeholder}
          onChange={(e) => {
            setText(e.target.value);
            if (place) onChange(null);
          }}
          autoComplete="off"
          onKeyDown={onKey}
        />
        <button type="button" className="icon-btn" onClick={() => void submit()} aria-label={`${label} ünvanını axtar`} disabled={busy}>
          <Icon name="search" />
        </button>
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
      {error && <p className="field__error">{error}</p>}
      {results && results.length > 0 && (
        <ul className="field__results" data-lenis-prevent>
          {results.map((r) => (
            <li key={`${r.lat},${r.lon}`}>
              <button
                type="button"
                onClick={() => {
                  onChange({ lat: r.lat, lon: r.lon, name: r.name });
                  setResults(null);
                }}
              >
                {r.name}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
