import type { Variant } from '@smartroute/core/types';

export const VARIANT_LABEL: Record<Variant, string> = {
  fastest: 'Ən sürətli',
  least_walk: 'Ən az piyada',
  fewest_transfers: 'Ən az dəyişmə',
  comfort: 'Ən rahat',
};

export const VARIANT_ORDER: Variant[] = ['fastest', 'least_walk', 'fewest_transfers', 'comfort'];
