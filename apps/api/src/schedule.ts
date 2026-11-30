/**
 * Rəsmi cədvəl (data/schedules.json). Cədvəl məlumatı UYDURULMUR: fayl boşdursa, heç bir "planlaşdırılmış vaxt" göstərilmir.
 * Hər qeyd məcburi mənbə URL-i tələb edir (data/fares.json ilə eyni qayda).
 *
 * Format (açar — avtobus nömrəsi):
 *  { "routes": { "205": { "source": "https://…", "times": ["06:00","06:20"] } } }            // marşrutun BİRİNCİ dayanacağından çıxış saatları
 *  { "routes": { "205": { "source": "https://…", "first": "06:00", "last": "23:30", "headwayMin": 15 } } }
 */
export interface ScheduleEntry {
  source: string;
  times?: string[];
  first?: string;
  last?: string;
  headwayMin?: number;
}
export type ScheduleTable = Record<string, ScheduleEntry>;

const HHMM = /^([01]\d|2[0-3]):([0-5]\d)$/;
const toMin = (s: string) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3));
export const fmtHHMM = (min: number) => {
  const m = ((Math.round(min) % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
};

export function parseSchedules(raw: unknown): ScheduleTable {
  const out: ScheduleTable = {};
  const routes = (raw as { routes?: Record<string, unknown> } | null)?.routes ?? {};
  for (const [ref, v] of Object.entries(routes)) {
    const e = v as Partial<ScheduleEntry>;
    if (typeof e?.source !== 'string' || !/^https?:\/\//.test(e.source)) {
      throw new Error(`schedules.json: "${ref}" üçün mənbə URL-i (source) məcburidir`);
    }
    const hasTimes = Array.isArray(e.times) && e.times.length > 0 && e.times.every((t) => HHMM.test(t));
    const hasHeadway =
      typeof e.first === 'string' && HHMM.test(e.first) && typeof e.last === 'string' && HHMM.test(e.last) &&
      typeof e.headwayMin === 'number' && e.headwayMin >= 1 && e.headwayMin <= 180;
    if (!hasTimes && !hasHeadway) throw new Error(`schedules.json: "${ref}" üçün "times" və ya "first/last/headwayMin" düzgün deyil`);
    out[ref] = { source: e.source, times: e.times, first: e.first, last: e.last, headwayMin: e.headwayMin };
  }
  return out;
}

/** Marşrutun ilk dayanacağından günlük çıxış dəqiqələri (0..1439). */
function departures(e: ScheduleEntry): number[] {
  if (e.times && e.times.length > 0) return e.times.map(toMin).sort((a, b) => a - b);
  const out: number[] = [];
  const last = toMin(e.last as string);
  for (let t = toMin(e.first as string); t <= last; t += e.headwayMin as number) out.push(t);
  return out;
}

/**
 * Bu dayanacaqdan növbəti planlaşdırılmış keçidlər: çıxış vaxtı + ilk dayanacaqdan bu dayanacağa təxmini yol vaxtı.
 * Dayanacaqdakı vaxt həmişə təxminidir (yol vaxtı hesablanır); çıxış saatları isə cədvəldən gəlir.
 */
export function nextPasses(e: ScheduleEntry, offsetMin: number, nowMin: number, count = 3): string[] {
  const deps = departures(e);
  const out: string[] = [];
  for (let day = 0; day < 2 && out.length < count; day++) {
    for (const d of deps) {
      const pass = d + offsetMin + day * 1440;
      if (pass >= nowMin && out.length < count) out.push(fmtHHMM(pass));
    }
  }
  return out;
}

/** Bakı vaxtı (UTC+4, yay/qış saatı yoxdur) ilə günün dəqiqəsi. */
export const bakuMinutesNow = (now = Date.now()) => Math.floor(now / 60000 + 240) % 1440;
