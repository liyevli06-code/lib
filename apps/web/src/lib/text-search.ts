/** Diakritiksiz, kiçik hərfli müqayisə (ə→e, ı→i, ş→s ...). */
const MAP: Record<string, string> = { ə: 'e', ı: 'i', ö: 'o', ü: 'u', ç: 'c', ş: 's', ğ: 'g' };

export function fold(s: string): string {
  return s
    .toLocaleLowerCase('az')
    .replace(/[əıöüçşğ]/g, (c) => MAP[c] ?? c)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export interface Searchable {
  id: string;
  name: string | null;
}

/** Ada görə dayanacaq axtarışı: əvvəldən uyğunluq üstündür, sonra istənilən yerdə. */
export function searchByName<T extends Searchable>(items: T[], query: string, limit = 12): T[] {
  const q = fold(query);
  if (q.length < 2) return [];
  const starts: T[] = [];
  const has: T[] = [];
  for (const it of items) {
    if (!it.name) continue;
    const n = fold(it.name);
    if (n.startsWith(q)) starts.push(it);
    else if (n.includes(q)) has.push(it);
    if (starts.length >= limit) break;
  }
  return [...starts, ...has].slice(0, limit);
}
