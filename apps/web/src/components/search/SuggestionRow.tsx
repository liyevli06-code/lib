import type { ReactNode } from 'react';
import type { PlaceSuggestion } from '@smartroute/core/types';
import { Icon } from '../ui/Icon';
import { CategoryIcon } from './CategoryIcon';

function highlight(text: string, query: string): ReactNode {
  const q = query.trim();
  if (q.length < 2) return text;
  const i = text.toLowerCase().indexOf(q.toLowerCase());
  if (i < 0) return text;
  return (
    <>
      {text.slice(0, i)}
      <mark className="sug__mark">{text.slice(i, i + q.length)}</mark>
      {text.slice(i + q.length)}
    </>
  );
}

interface Props {
  id: string;
  active: boolean;
  suggestion: PlaceSuggestion;
  query: string;
  recent?: boolean;
  onPick: () => void;
  onHover: () => void;
}

export function SuggestionRow({ id, active, suggestion: s, query, recent, onPick, onHover }: Props) {
  return (
    <li
      id={id}
      role="option"
      aria-selected={active}
      className={`sug ${active ? 'sug--active' : ''}`}
      onClick={onPick}
      onMouseMove={onHover}
    >
      {recent ? (
        <span className="cat cat--recent" aria-hidden="true">
          <Icon name="history" size={18} />
        </span>
      ) : (
        <CategoryIcon category={s.category} />
      )}
      <span className="sug__text">
        <span className="sug__name">{highlight(s.name, query)}</span>
        <span className="sug__addr">
          {s.address || 'Bakı'} <span className="sug__kind">· {s.categoryLabel}</span>
        </span>
      </span>
    </li>
  );
}
