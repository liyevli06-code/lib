import type { SearchResult, Variant } from '@smartroute/core/types';
import { VARIANT_LABEL, VARIANT_ORDER } from '../../lib/variants';

interface Props {
  result: SearchResult;
  active: Variant | 'all';
  onChange: (v: Variant | 'all') => void;
}

export function VariantTabs({ result, active, onChange }: Props) {
  const present = VARIANT_ORDER.filter((v) => result.itineraries.some((i) => i.tags.includes(v)));
  return (
    <div className="tabs" role="tablist" aria-label="Marşrut variantları">
      <button
        role="tab"
        aria-selected={active === 'all'}
        className={`tab ${active === 'all' ? 'tab--on' : ''}`}
        onClick={() => onChange('all')}
      >
        Hamısı
      </button>
      {present.map((v) => (
        <button
          key={v}
          role="tab"
          aria-selected={active === v}
          className={`tab ${active === v ? 'tab--on' : ''}`}
          onClick={() => onChange(v)}
        >
          {VARIANT_LABEL[v]}
        </button>
      ))}
    </div>
  );
}
