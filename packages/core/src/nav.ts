import { DEFAULT_ASSUMPTIONS } from './assumptions';
import { haversineM } from './geo';
import type { Itinerary, LatLon, RideLeg } from './types';

/**
 * Canlı naviqasiya məntiqi (saf funksiyalar). Yalnız istifadəçinin real GPS mövqeyindən istifadə edir:
 * avtobusun öz GPS-i yoxdur, ona görə avtobusun yeri HEÇ VAXT təxmin edilib göstərilmir.
 */

export interface NavPath {
  points: LatLon[];
  /** i-ci seqment (points[i] → points[i+1]) hansı mərhələyə (leg) aiddir */
  segLeg: number[];
  /** points[i]-ə qədər yığılmış düz xətt məsafəsi (m) */
  cum: number[];
  legStartCum: number[];
  legEndCum: number[];
  total: number;
}

const near = (a: LatLon, b: LatLon) => Math.abs(a.lat - b.lat) < 1e-5 && Math.abs(a.lon - b.lon) < 1e-5;

export function buildNavPath(it: Itinerary): NavPath {
  const points: LatLon[] = [];
  const segLeg: number[] = [];
  const cum: number[] = [];
  const legStartCum: number[] = [];
  const legEndCum: number[] = [];
  let total = 0;

  it.legs.forEach((leg, k) => {
    const pts: LatLon[] =
      leg.type === 'walk'
        ? [leg.from, leg.to]
        : leg.stops.map((s) => ({ lat: s.lat, lon: s.lon }));
    legStartCum.push(total);
    pts.forEach((p, i) => {
      const last = points[points.length - 1];
      if (last && near(last, p)) return; // mərhələlərin birləşmə nöqtəsi təkrarlanmır
      if (last) {
        total += haversineM(last, p);
        segLeg.push(k);
      }
      points.push({ lat: p.lat, lon: p.lon });
      cum.push(total);
      void i;
    });
    legEndCum.push(total);
  });
  return { points, segLeg, cum, legStartCum, legEndCum, total };
}

export interface PathFix {
  progressM: number;
  distM: number;
  segIndex: number;
  legIndex: number;
}

/** Nöqtəni yerli metr koordinatlarına çevirir (kiçik məsafələr üçün dəqiqdir). */
function local(p: LatLon, ref: LatLon): [number, number] {
  const k = Math.cos((ref.lat * Math.PI) / 180);
  return [(p.lon - ref.lon) * 111320 * k, (p.lat - ref.lat) * 110540];
}

/**
 * İstifadəçinin yol üzərindəki ən yaxın nöqtəsi. `hintM` verilərsə, ilk növbədə əvvəlki irəliləyişin
 * ətrafında (−100 m … +1500 m) axtarılır ki, dövri marşrutlarda mövqe geriyə/irəliyə tullanmasın.
 */
export function locateOnPath(path: NavPath, pos: LatLon, hintM?: number): PathFix {
  const scan = (lo: number, hi: number): PathFix | null => {
    let best: PathFix | null = null;
    for (let i = 0; i < path.points.length - 1; i++) {
      if (path.cum[i + 1] < lo || path.cum[i] > hi) continue;
      const a = path.points[i];
      const [bx, by] = local(path.points[i + 1], a);
      const [px, py] = local(pos, a);
      const len2 = bx * bx + by * by;
      const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, (px * bx + py * by) / len2));
      const dx = px - t * bx;
      const dy = py - t * by;
      const distM = Math.sqrt(dx * dx + dy * dy);
      if (!best || distM < best.distM) {
        best = {
          progressM: path.cum[i] + t * Math.sqrt(len2),
          distM,
          segIndex: i,
          legIndex: path.segLeg[i],
        };
      }
    }
    return best;
  };
  if (path.points.length < 2) {
    return { progressM: 0, distM: path.points[0] ? haversineM(pos, path.points[0]) : 0, segIndex: 0, legIndex: 0 };
  }
  if (hintM !== undefined) {
    const windowed = scan(hintM - 100, hintM + 1500);
    if (windowed && windowed.distM < 250) return windowed;
  }
  return scan(-Infinity, Infinity) as PathFix;
}

/** Gedilən və qalan hissələrə bölünmüş yol (xəritədə fərqləndirmək üçün). */
export function splitPathAt(path: NavPath, progressM: number): { done: LatLon[]; rest: LatLon[] } {
  const p = Math.max(0, Math.min(path.total, progressM));
  const done: LatLon[] = [];
  const rest: LatLon[] = [];
  for (let i = 0; i < path.points.length; i++) {
    if (path.cum[i] <= p) done.push(path.points[i]);
    else rest.push(path.points[i]);
  }
  // kəsilmə nöqtəsi
  let cut: LatLon | null = null;
  for (let i = 0; i < path.points.length - 1; i++) {
    if (path.cum[i] <= p && p <= path.cum[i + 1]) {
      const seg = path.cum[i + 1] - path.cum[i];
      const t = seg === 0 ? 0 : (p - path.cum[i]) / seg;
      const a = path.points[i];
      const b = path.points[i + 1];
      cut = { lat: a.lat + (b.lat - a.lat) * t, lon: a.lon + (b.lon - a.lon) * t };
      break;
    }
  }
  if (cut) {
    done.push(cut);
    rest.unshift(cut);
  }
  return { done, rest };
}

export type NavPhase = 'walk_to_stop' | 'wait_at_stop' | 'on_bus' | 'transfer_walk' | 'walk_to_dest' | 'arrived';

export interface Guidance {
  phase: NavPhase;
  legIndex: number;
  instruction: string;
  detail: string | null;
  nextStopName: string | null;
  distanceToNextM: number | null;
  /** Avtobusdan düşməyə qalan dayanacaq sayı (yalnız avtobusda) */
  stopsLeft: number | null;
  remainingM: number;
  remainingMin: number;
  /** 0..1 */
  progress: number;
  distToPathM: number;
  /** Marşrutdan kənardadır (mərhələyə uyğun hədd + GPS dəqiqliyi aşılıb) */
  offRoute: boolean;
  progressM: number;
}

export const WALK_OFF_ROUTE_M = 60;
/** Avtobus xətti dayanacaqlar arası düz xəttdir, real yol isə fərqli ola bilər — hədd genişdir. */
export const RIDE_OFF_ROUTE_M = 150;
const AT_STOP_M = 40;
const ARRIVED_M = 25;

export const fmtDist = (m: number): string =>
  m >= 1000 ? `${(m / 1000).toFixed(1).replace('.', ',')} km` : `${Math.max(5, Math.round(m / 10) * 10)} metr`;

const stopLabel = (name: string | null | undefined) => name ?? 'adsız dayanacaq';

export function computeGuidance(
  it: Itinerary,
  path: NavPath,
  pos: LatLon & { accuracy?: number | null },
  hintM?: number,
): Guidance {
  const fix = locateOnPath(path, pos, hintM);
  const k = fix.legIndex;
  const leg = it.legs[k];
  const progress = fix.progressM;
  const acc = pos.accuracy ?? 0;
  const walkScale = (l: (typeof it.legs)[number], idx: number) => {
    const straight = path.legEndCum[idx] - path.legStartCum[idx];
    return l.type === 'walk' && straight > 0 ? l.distanceM / straight : 1;
  };

  // qalan məsafə (yol boyu, piyada hissələri real təxmin əmsalı ilə)
  let remainingM = 0;
  let remainingMin = 0;
  it.legs.forEach((l, i) => {
    const len = path.legEndCum[i] - path.legStartCum[i];
    const left = i < k ? 0 : i === k ? Math.max(0, path.legEndCum[i] - progress) : len;
    const frac = len > 0 ? left / len : i < k ? 0 : 1;
    if (l.type === 'walk') {
      remainingM += left * walkScale(l, i);
      remainingMin += l.durationMin * frac;
    } else {
      remainingM += left * DEFAULT_ASSUMPTIONS.rideDetourFactor;
      remainingMin += l.rideMin * frac;
      const boarded = i < k || (i === k && progress - path.legStartCum[i] >= AT_STOP_M);
      if (!boarded) remainingMin += l.waitMin;
    }
  });
  const prog = path.total > 0 ? Math.max(0, Math.min(1, progress / path.total)) : 1;

  const base = {
    legIndex: k,
    remainingM: Math.round(remainingM),
    remainingMin: Math.max(0, Math.round(remainingMin)),
    progress: prog,
    distToPathM: Math.round(fix.distM),
    progressM: progress,
    stopsLeft: null as number | null,
    nextStopName: null as string | null,
    distanceToNextM: null as number | null,
  };
  const threshold = (leg?.type === 'ride' ? RIDE_OFF_ROUTE_M : WALK_OFF_ROUTE_M) + Math.min(acc, 100);
  const offRoute = fix.distM > threshold;

  // Çatma yalnız təyinat nöqtəsinə REAL yaxınlıqla müəyyən olunur (yola proyeksiya ilə yox)
  const endPoint = path.points[path.points.length - 1];
  const finished = !!endPoint && haversineM(pos, endPoint) <= ARRIVED_M + Math.min(acc, 50);
  if (!leg || finished) {
    return {
      ...base,
      phase: 'arrived',
      instruction: 'Təyinat nöqtəsinə çatdınız',
      detail: null,
      remainingM: 0,
      remainingMin: 0,
      progress: 1,
      offRoute: false,
    };
  }

  if (leg.type === 'walk') {
    const toEnd = (path.legEndCum[k] - progress) * walkScale(leg, k);
    const nextRide = it.legs.slice(k + 1).find((l): l is RideLeg => l.type === 'ride');
    const hadRide = it.legs.slice(0, k).some((l) => l.type === 'ride');
    if (!nextRide) {
      return {
        ...base,
        phase: 'walk_to_dest',
        instruction: `Təyinat nöqtəsinə ${fmtDist(toEnd)} qalıb`,
        detail: null,
        distanceToNextM: Math.round(toEnd),
        offRoute,
      };
    }
    const stopName = stopLabel(nextRide.boardStop.name);
    if (toEnd <= AT_STOP_M) {
      return {
        ...base,
        phase: 'wait_at_stop',
        instruction: `${nextRide.routeRef} nömrəli avtobusa min`,
        detail: `${stopName} dayanacağı`,
        nextStopName: nextRide.boardStop.name,
        distanceToNextM: Math.round(toEnd),
        offRoute,
      };
    }
    return {
      ...base,
      phase: hadRide ? 'transfer_walk' : 'walk_to_stop',
      instruction: hadRide
        ? `Avtobusdan düşdünüz. ${stopName} dayanacağına keçin (${fmtDist(toEnd)})`
        : `Avtobus dayanacağına ${fmtDist(toEnd)} qalıb`,
      detail: `${stopName} · ${nextRide.routeRef} nömrəli avtobus`,
      nextStopName: nextRide.boardStop.name,
      distanceToNextM: Math.round(toEnd),
      offRoute,
    };
  }

  // Avtobus mərhələsi: yol üzərindəki nöqtələr dayanaqlardır
  const startCum = path.legStartCum[k];
  const stops = leg.stops;
  const stopCum: number[] = [];
  {
    // dayanacaqların yoldakı kumulyativ məsafəsi (birləşmə nöqtələri təkrarlanmadığı üçün yenidən hesablanır)
    let acc2 = startCum;
    stopCum.push(acc2);
    for (let i = 1; i < stops.length; i++) {
      acc2 += haversineM(stops[i - 1], stops[i]);
      stopCum.push(acc2);
    }
  }
  if (progress - startCum < AT_STOP_M) {
    return {
      ...base,
      phase: 'wait_at_stop',
      instruction: `${leg.routeRef} nömrəli avtobusa min`,
      detail: `${stopLabel(leg.boardStop.name)} dayanacağı`,
      nextStopName: leg.boardStop.name,
      distanceToNextM: Math.max(0, Math.round(stopCum[0] - progress)),
      offRoute,
    };
  }
  let passed = 0;
  while (passed < stops.length && stopCum[passed] <= progress + 15) passed++;
  const nextIdx = Math.min(passed, stops.length - 1);
  const stopsLeft = stops.length - passed; // düşmə dayanacağı daxil
  const next = stops[nextIdx];
  const dNext = Math.max(0, Math.round((stopCum[nextIdx] - progress) * DEFAULT_ASSUMPTIONS.rideDetourFactor));
  const alightName = stopLabel(leg.alightStop.name);
  return {
    ...base,
    phase: 'on_bus',
    instruction:
      stopsLeft <= 1
        ? `Növbəti dayanacaqda düşməlisən: ${alightName}`
        : `Düşməyinə ${stopsLeft} dayanacaq qalıb`,
    detail: `${leg.routeRef} nömrəli avtobus · düşəcəyin dayanacaq: ${alightName}`,
    nextStopName: next.name,
    distanceToNextM: dNext,
    stopsLeft: Math.max(0, stopsLeft),
    offRoute,
  };
}
