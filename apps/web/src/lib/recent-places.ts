import type { PlaceSuggestion } from '@smartroute/core/types';

const KEY = 'smartroute:recent-places:v1';
const MAX = 8;

export function loadRecent(): PlaceSuggestion[] {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as PlaceSuggestion[]) : [];
  } catch {
    return [];
  }
}

export function addRecent(place: PlaceSuggestion): PlaceSuggestion[] {
  const next = [place, ...loadRecent().filter((p) => p.id !== place.id)].slice(0, MAX);
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* saxlama əlçatan deyil */
  }
  return next;
}

export function clearRecent(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}
