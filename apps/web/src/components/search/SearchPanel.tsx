import type { Place, PlannerState } from '../../hooks/usePlanner';
import { Icon } from '../ui/Icon';
import { PlaceField } from './PlaceField';

export type PickMode = 'from' | 'to' | null;

interface Props {
  state: PlannerState;
  pickMode: PickMode;
  locating: boolean;
  onFrom: (p: Place | null) => void;
  onTo: (p: Place | null) => void;
  onSwap: () => void;
  onAccessible: (v: boolean) => void;
  onLocate: () => void;
  onPick: (m: PickMode) => void;
  onSubmit: () => void;
}

export function SearchPanel({
  state,
  pickMode,
  locating,
  onFrom,
  onTo,
  onSwap,
  onAccessible,
  onLocate,
  onPick,
  onSubmit,
}: Props) {
  const ready = state.from !== null && state.to !== null;
  return (
    <form
      className="search"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
    >
      <div className="search__fields">
        <PlaceField
          label="Haradan"
          placeholder="Məs., 28 May metrosu"
          place={state.from}
          onChange={onFrom}
          onLocate={onLocate}
          locating={locating}
          onPickOnMap={() => onPick(pickMode === 'from' ? null : 'from')}
          picking={pickMode === 'from'}
        />
        <button type="button" className="swap-btn" onClick={onSwap} aria-label="Yerlərini dəyiş">
          <Icon name="swap" />
        </button>
        <PlaceField
          label="Haraya"
          placeholder="Məs., Dəniz Mall"
          place={state.to}
          onChange={onTo}
          onPickOnMap={() => onPick(pickMode === 'to' ? null : 'to')}
          picking={pickMode === 'to'}
        />
      </div>

      <label className="check">
        <input
          type="checkbox"
          checked={state.accessibleOnly}
          onChange={(e) => onAccessible(e.target.checked)}
        />
        <span className="check__box" />
        <span>
          <Icon name="access" size={16} /> Yalnız əlçatan dayanacaqlar
        </span>
      </label>

      <button type="submit" className="btn btn--primary btn--block" disabled={!ready || state.status === 'loading'}>
        {state.status === 'loading' ? 'Hesablanır…' : 'Marşrutu tap'}
      </button>
      {!ready && (
        <p className="search__hint">
          Hər iki ünvanı axtarıb siyahıdan seçin, GPS işlədin və ya xəritədə nöqtə seçin.
        </p>
      )}
    </form>
  );
}
