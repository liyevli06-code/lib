import type { Network, Route, Stop, Tri } from '@smartroute/core';
import type { OverpassElement, OverpassResponse } from './overpass';

export interface FareEntry {
  fareAzn: number;
  source: string;
}
export type FareTable = Record<string, FareEntry>;

export interface BuildReport {
  skippedRoutes: { id: string; reason: string }[];
}

const triFromOsm = (v: string | undefined): Tri =>
  v === 'yes' ? true : v === 'no' ? false : null; // "limited" və s. -> məlumat yoxdur

/** "10", "5.5" (dəq) və ya "hh:mm[:ss]" -> dəqiqə; başqa formatlar -> null */
export function parseIntervalMin(v: string | undefined): number | null {
  if (!v) return null;
  const t = v.trim();
  if (/^\d+(\.\d+)?$/.test(t)) {
    const n = Number(t);
    return n > 0 ? n : null;
  }
  const m = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(t);
  if (m) {
    const min = Number(m[1]) * 60 + Number(m[2]) + Number(m[3] ?? 0) / 60;
    return min > 0 ? min : null;
  }
  return null;
}

const pickName = (tags: Record<string, string> | undefined): string | null =>
  tags?.['name:az'] ?? tags?.name ?? null;

export function buildNetwork(
  osm: OverpassResponse,
  fares: FareTable = {},
  now: Date = new Date(),
): { network: Network; report: BuildReport } {
  const nodes = new Map<number, OverpassElement>();
  const ways = new Map<number, OverpassElement>();
  const relations: OverpassElement[] = [];
  for (const el of osm.elements) {
    if (el.type === 'node') nodes.set(el.id, el);
    else if (el.type === 'way') ways.set(el.id, el);
    else if (el.type === 'relation') relations.push(el);
  }

  const usedStops = new Map<string, Stop>();
  const routes: Route[] = [];
  const report: BuildReport = { skippedRoutes: [] };

  for (const rel of relations) {
    const tags = rel.tags ?? {};
    const id = `r${rel.id}`;
    const members = rel.members ?? [];

    const nodeMembers = members.filter((m) => m.type === 'node' && nodes.has(m.ref));
    const platforms = nodeMembers.filter((m) => m.role.startsWith('platform'));
    const chosen = platforms.length >= 2 ? platforms : nodeMembers.filter((m) => m.role.startsWith('stop'));

    const stopIds: string[] = [];
    for (const m of chosen) {
      const sid = `n${m.ref}`;
      if (stopIds[stopIds.length - 1] === sid) continue;
      stopIds.push(sid);
    }

    if (!tags.ref) {
      report.skippedRoutes.push({ id, reason: 'ref (nömrə) yoxdur' });
      continue;
    }
    if (stopIds.length < 2) {
      report.skippedRoutes.push({ id, reason: 'ən azı 2 dayanacaq tapılmadı' });
      continue;
    }

    for (const sid of stopIds) {
      if (usedStops.has(sid)) continue;
      const n = nodes.get(Number(sid.slice(1))) as OverpassElement;
      usedStops.set(sid, {
        id: sid,
        name: pickName(n.tags),
        lat: n.lat as number,
        lon: n.lon as number,
        wheelchair: triFromOsm(n.tags?.wheelchair),
      });
    }

    const segments: [number, number][][] = [];
    for (const m of members) {
      if (m.type !== 'way' || m.role.startsWith('platform') || m.role.startsWith('stop')) continue;
      const g = ways.get(m.ref)?.geometry;
      if (g && g.length >= 2) segments.push(g.map((p) => [p.lon, p.lat] as [number, number]));
    }

    const fare = fares[tags.ref];
    routes.push({
      id,
      ref: tags.ref,
      name: tags.name ?? null,
      from: tags.from ?? null,
      to: tags.to ?? null,
      operator: tags.operator ?? null,
      stopIds,
      shape: segments.length > 0 ? segments : null,
      fareAzn: fare ? fare.fareAzn : null,
      fareSource: fare ? fare.source : null,
      wheelchair: triFromOsm(tags.wheelchair),
      schedule: {
        intervalMin: parseIntervalMin(tags.interval),
        openingHours: tags.opening_hours ?? null,
      },
    });
  }

  const stops = [...usedStops.values()];
  const network: Network = {
    meta: {
      city: 'Bakı',
      generatedAt: now.toISOString(),
      sources: [
        {
          name: 'OpenStreetMap (avtobus marşrut əlaqələri və dayanacaqlar)',
          url: 'https://www.openstreetmap.org/copyright',
          license: 'ODbL 1.0',
        },
        ...(Object.keys(fares).length > 0
          ? [
              {
                name: 'Əl ilə təsdiqlənmiş gediş haqları (data/fares.json)',
                url: 'https://github.com/liyevli06-code/lib/blob/main/data/fares.json',
                license: 'hər qeydin öz mənbəsi göstərilib',
              },
            ]
          : []),
      ],
      counts: { stops: stops.length, routes: routes.length },
      coverage: {
        routesWithFare: routes.filter((r) => r.fareAzn !== null).length,
        routesWithSchedule: routes.filter(
          (r) => r.schedule.intervalMin !== null || r.schedule.openingHours !== null,
        ).length,
        routesWithShape: routes.filter((r) => r.shape !== null).length,
        stopsWithWheelchair: stops.filter((s) => s.wheelchair !== null).length,
        stopsWithName: stops.filter((s) => s.name !== null).length,
      },
    },
    stops,
    routes,
  };
  return { network, report };
}

export function validateFares(raw: unknown): FareTable {
  if (raw === null || typeof raw !== 'object') throw new Error('fares.json obyekt olmalıdır');
  const table = (raw as { routes?: Record<string, unknown> }).routes ?? {};
  const out: FareTable = {};
  for (const [ref, v] of Object.entries(table)) {
    const e = v as Partial<FareEntry>;
    if (typeof e.fareAzn !== 'number' || !(e.fareAzn >= 0)) {
      throw new Error(`fares.json: "${ref}" üçün fareAzn düzgün deyil`);
    }
    if (typeof e.source !== 'string' || !/^https?:\/\//.test(e.source)) {
      throw new Error(`fares.json: "${ref}" üçün mənbə URL-i (source) məcburidir`);
    }
    out[ref] = { fareAzn: e.fareAzn, source: e.source };
  }
  return out;
}
