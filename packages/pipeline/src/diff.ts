import type { Network } from '@smartroute/core';

export interface NetworkChanges {
  generatedAt: string;
  previousGeneratedAt: string | null;
  added: { id: string; ref: string }[];
  removed: { id: string; ref: string }[];
  changed: { id: string; ref: string; reason: string }[];
}

/** Əvvəlki və yeni dataset arasında marşrut dəyişikliklərini tapır. */
export function diffNetworks(prev: Network | null, next: Network): NetworkChanges {
  const out: NetworkChanges = {
    generatedAt: next.meta.generatedAt,
    previousGeneratedAt: prev?.meta.generatedAt ?? null,
    added: [],
    removed: [],
    changed: [],
  };
  if (!prev) return out;

  const prevById = new Map(prev.routes.map((r) => [r.id, r]));
  const nextById = new Map(next.routes.map((r) => [r.id, r]));

  for (const r of next.routes) {
    const old = prevById.get(r.id);
    if (!old) {
      out.added.push({ id: r.id, ref: r.ref });
      continue;
    }
    if (old.stopIds.join(',') !== r.stopIds.join(',')) {
      out.changed.push({ id: r.id, ref: r.ref, reason: 'Dayanacaqlar siyahısı dəyişib' });
    } else if (old.ref !== r.ref) {
      out.changed.push({ id: r.id, ref: r.ref, reason: `Nömrə dəyişib: ${old.ref} → ${r.ref}` });
    }
  }
  for (const r of prev.routes) {
    if (!nextById.has(r.id)) out.removed.push({ id: r.id, ref: r.ref });
  }
  return out;
}
