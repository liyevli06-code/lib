import { sortItineraries } from '@smartroute/core';
import type { Itinerary, Variant } from '@smartroute/core/types';

export interface Group {
  key: 'direct' | 'one' | 'two';
  title: string;
  subtitle: string;
  items: Itinerary[];
}

/** Nəticələr dəyişmə sayına görə ayrı qruplara bölünür; hər qrup seçilmiş sıralama ilə düzülür. */
export function groupItineraries(list: Itinerary[], sort: Variant): Group[] {
  const by = (pred: (t: number) => boolean) => sortItineraries(list.filter((i) => pred(i.transfers)), sort);
  return [
    { key: 'direct' as const, title: 'Birbaşa marşrut', subtitle: '0 dəyişmə', items: by((t) => t === 0) },
    { key: 'one' as const, title: '1 dəyişmə ilə', subtitle: '2 avtobus', items: by((t) => t === 1) },
    { key: 'two' as const, title: '2 və daha çox dəyişmə', subtitle: '3+ avtobus', items: by((t) => t >= 2) },
  ];
}

export const SORT_OPTIONS: { id: Variant; label: string }[] = [
  { id: 'fastest', label: 'Ən sürətli' },
  { id: 'least_walk', label: 'Ən az piyada' },
  { id: 'fewest_transfers', label: 'Ən az dəyişmə' },
  { id: 'comfort', label: 'Ən rahat' },
];
