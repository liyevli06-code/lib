export interface SavedPlace {
  lat: number;
  lon: number;
  name: string;
}

export interface SavedRoute {
  id: string;
  from: SavedPlace;
  to: SavedPlace;
  savedAt: string;
}

const KEY = 'smartroute:saved:v1';

export function loadSaved(): SavedRoute[] {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as SavedRoute[]) : [];
  } catch {
    return [];
  }
}

function persist(list: SavedRoute[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    /* saxlama əlçatan deyil (məsələn, private rejim) */
  }
}

const idOf = (from: SavedPlace, to: SavedPlace) =>
  `${from.lat.toFixed(4)},${from.lon.toFixed(4)}>${to.lat.toFixed(4)},${to.lon.toFixed(4)}`;

export function isSaved(list: SavedRoute[], from: SavedPlace, to: SavedPlace): boolean {
  const id = idOf(from, to);
  return list.some((s) => s.id === id);
}

export function toggleSaved(list: SavedRoute[], from: SavedPlace, to: SavedPlace): SavedRoute[] {
  const id = idOf(from, to);
  const next = list.some((s) => s.id === id)
    ? list.filter((s) => s.id !== id)
    : [{ id, from, to, savedAt: new Date().toISOString() }, ...list].slice(0, 30);
  persist(next);
  return next;
}

export function removeSaved(list: SavedRoute[], id: string): SavedRoute[] {
  const next = list.filter((s) => s.id !== id);
  persist(next);
  return next;
}
