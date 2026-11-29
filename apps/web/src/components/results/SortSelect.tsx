import type { Variant } from '@smartroute/core/types';
import { SORT_OPTIONS } from '../../lib/groups';

interface Props {
  value: Variant;
  onChange: (v: Variant) => void;
}

export function SortSelect({ value, onChange }: Props) {
  return (
    <div className="sorter" role="radiogroup" aria-label="Sıralama">
      {SORT_OPTIONS.map((o) => (
        <button
          key={o.id}
          type="button"
          role="radio"
          aria-checked={value === o.id}
          className={`sorter__opt ${value === o.id ? 'sorter__opt--on' : ''}`}
          onClick={() => onChange(o.id)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
