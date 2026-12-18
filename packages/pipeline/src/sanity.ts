import type { Network } from '@smartroute/core';

/** Yeni məlumat əvvəlkindən kəskin azdırsa (Overpass natamam cavab verəndə olur), faylın üzərinə yazılmır. */
export const MIN_KEEP_RATIO = 0.8;

export function assertPlausible(previous: Network | null, next: Network): void {
  if (!previous) return;
  const check = (label: string, before: number, after: number) => {
    if (before >= 20 && after < before * MIN_KEEP_RATIO) {
      throw new Error(
        `Yeni məlumat şübhəlidir: ${label} ${before} → ${after} (>${Math.round((1 - MIN_KEEP_RATIO) * 100)}% azalma). ` +
          'Overpass natamam cavab vermiş ola bilər — mövcud fayl saxlanıldı. Yenə də yazmaq üçün --force istifadə edin.',
      );
    }
  };
  check('marşrut sayı', previous.meta.counts.routes, next.meta.counts.routes);
  check('dayanacaq sayı', previous.meta.counts.stops, next.meta.counts.stops);
}
