import { useMemo, useState } from 'react';
import type { LiteStop } from '../../lib/api';
import type { FavStop } from '../../lib/favorites';
import { stopName } from '../../lib/format';
import { searchByName } from '../../lib/text-search';
import { Icon } from '../ui/Icon';

interface Props {
  stops: LiteStop[] | null;
  favs: FavStop[];
  onOpen: (id: string) => void;
}

/** Dayanacaq axtarışı (ada görə, diakritiksiz) və sevimlilər. Məlumat yalnız real dayanacaq bazasından gəlir. */
export function StopsTab({ stops, favs, onOpen }: Props) {
  const [q, setQ] = useState('');
  const hits = useMemo(() => (stops ? searchByName(stops, q) : []), [stops, q]);
  return (
    <div className="stopstab">
      <label className="field">
        <Icon name="search" size={16} />
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Dayanacaq adı axtar…"
          aria-label="Dayanacaq axtar"
          disabled={!stops}
        />
      </label>
      {!stops && <p className="muted">Dayanacaq siyahısı yüklənir…</p>}
      {q.trim().length >= 2 && hits.length === 0 && stops && <p className="muted">Belə dayanacaq tapılmadı.</p>}
      <ul className="srow-list">
        {hits.map((s) => (
          <li key={s.id}>
            <button type="button" className="srow srow--btn" onClick={() => onOpen(s.id)}>
              <Icon name="bus" size={16} /> {stopName(s.name)}
            </button>
          </li>
        ))}
      </ul>
      <h3 className="spanel__h">Sevimli dayanacaqlar</h3>
      {favs.length === 0 ? (
        <p className="muted">Hələ sevimli dayanacaq yoxdur. Dayanacaq panelində ulduz işarəsinə basın.</p>
      ) : (
        <ul className="srow-list">
          {favs.map((s) => (
            <li key={s.id}>
              <button type="button" className="srow srow--btn" onClick={() => onOpen(s.id)}>
                <Icon name="star" size={16} /> {stopName(s.name)}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
