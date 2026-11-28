import type { SavedRoute } from '../../lib/saved-routes';
import { shortAddress } from '../../lib/format';
import { Icon } from '../ui/Icon';

interface Props {
  items: SavedRoute[];
  onOpen: (s: SavedRoute) => void;
  onRemove: (id: string) => void;
}

export function SavedRoutes({ items, onOpen, onRemove }: Props) {
  if (items.length === 0) {
    return (
      <p className="empty">
        Hələ yadda saxlanmış marşrut yoxdur. Nəticədə ulduz işarəsinə basın — bu cihazda saxlanacaq.
      </p>
    );
  }
  return (
    <ul className="saved">
      {items.map((s) => (
        <li key={s.id} className="saved__item">
          <button type="button" className="saved__open" onClick={() => onOpen(s)}>
            <span>{shortAddress(s.from.name)}</span>
            <Icon name="arrow" size={14} className="muted" />
            <span>{shortAddress(s.to.name)}</span>
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={() => onRemove(s.id)}
            aria-label="Yadda saxlanılanlardan sil"
          >
            <Icon name="close" size={16} />
          </button>
        </li>
      ))}
    </ul>
  );
}
