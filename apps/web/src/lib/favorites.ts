const KEY = 'smartroute.favStops.v1';

export interface FavStop {
  id: string;
  name: string | null;
  lat: number;
  lon: number;
}

export function loadFavs(): FavStop[] {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(raw) ? raw.filter((f) => f && typeof f.id === 'string') : [];
  } catch {
    return [];
  }
}

function save(list: FavStop[]): FavStop[] {
  try {
    localStorage.setItem(KEY, JSON.stringify(list.slice(0, 50)));
  } catch {
    /* yaddaş əlçatan deyil — yalnız bu sessiyada qalır */
  }
  return list;
}

export const isFav = (list: FavStop[], id: string) => list.some((f) => f.id === id);

export function toggleFav(list: FavStop[], stop: FavStop): FavStop[] {
  return save(
    isFav(list, stop.id)
      ? list.filter((f) => f.id !== stop.id)
      : [{ id: stop.id, name: stop.name, lat: stop.lat, lon: stop.lon }, ...list],
  );
}
