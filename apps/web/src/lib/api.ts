import type { PlaceSuggestion, Route, SearchResult, Stop } from '@smartroute/core/types';

const BASE = (import.meta.env.VITE_API_BASE as string | undefined) ?? '';

export class ApiError extends Error {
  code: string;
  status: number;
  constructor(message: string, code: string, status: number) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${BASE}${path}`, init);
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') throw e;
    throw new ApiError(`Serverə qoşulmaq mümkün olmadı (${BASE || 'API ünvanı təyin edilməyib'}). İnternet bağlantısını və ya CORS parametrini yoxlayın.`, 'network', 0);
  }
  const body = (await res.json().catch(() => null)) as
    | (T & { error?: string; message?: string })
    | null;
  if (!res.ok) {
    // JSON olmayan cavab: adətən API ünvanı (VITE_API_BASE) qurulmayıb və ya server işləmir
    const apiMissing = body === null && (res.status === 404 || res.status >= 500);
    throw new ApiError(
      body?.message ??
        (apiMissing
          ? `Server (API) tapılmadı. İşlədilən API ünvanı: ${BASE || 'təyin edilməyib (VITE_API_BASE boşdur)'} · status ${res.status}`
          : 'Gözlənilməz xəta baş verdi.'),
      body?.error ?? (apiMissing ? 'api_unreachable' : 'unknown'),
      res.status,
    );
  }
  return body as T;
}

export interface MetaResponse {
  city: string;
  generatedAt: string;
  ageDays: number;
  sources: { name: string; url: string; license: string }[];
  counts: { stops: number; routes: number };
  coverage: {
    routesWithFare: number;
    routesWithSchedule: number;
    routesWithShape: number;
    stopsWithWheelchair: number;
    stopsWithName: number;
  };
  changes: {
    generatedAt: string;
    previousGeneratedAt: string | null;
    added: { id: string; ref: string }[];
    removed: { id: string; ref: string }[];
    changed: { id: string; ref: string; reason: string }[];
  } | null;
  realtime: { available: boolean; reason?: string };
}

export interface NearbyStop {
  stop: Stop;
  distM: number;
  routes: {
    id: string;
    ref: string;
    from: string | null;
    to: string | null;
    intervalMin: number | null;
    openingHours: string | null;
  }[];
}

export interface StopRoute {
  id: string;
  ref: string;
  name: string | null;
  from: string | null;
  to: string | null;
  terminalStop: string;
  nextStop: string | null;
  stopsAfter: number;
  isTerminal: boolean;
  intervalMin: number | null;
  openingHours: string | null;
  fareAzn: number | null;
}

export interface StopDetail {
  stop: Stop;
  routes: StopRoute[];
  arrivals: {
    realtime: { available: boolean; reason?: string };
    scheduled: {
      routeId: string;
      ref: string;
      intervalMin: number | null;
      openingHours: string | null;
      nextPasses: string[] | null;
      timetableSource: string | null;
    }[];
    scheduleAvailable: boolean;
  };
}

export type RouteWithStops = Route & { stops: Stop[] };

export interface LiteStop {
  id: string;
  name: string | null;
  lat: number;
  lon: number;
}

export const api = {
  meta: () => request<MetaResponse>('/api/meta'),
  suggest: (q: string, signal?: AbortSignal) =>
    request<{ results: PlaceSuggestion[] }>(`/api/places/suggest?q=${encodeURIComponent(q)}`, { signal }).then(
      (r) => r.results,
    ),
  reverse: (lat: number, lon: number) =>
    request<{ name: string | null }>(`/api/reverse?lat=${lat}&lon=${lon}`).then((r) => r.name),
  route: (body: {
    from: { lat: number; lon: number; name?: string | null };
    to: { lat: number; lon: number; name?: string | null };
    accessibleOnly?: boolean;
  }) =>
    request<SearchResult>('/api/route', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
  nearby: (lat: number, lon: number, radius = 500) =>
    request<{ stops: NearbyStop[] }>(`/api/stops/nearby?lat=${lat}&lon=${lon}&radius=${radius}`).then(
      (r) => r.stops,
    ),
  routeDetail: (id: string) => request<RouteWithStops>(`/api/routes/${encodeURIComponent(id)}`),
  stops: () => request<{ stops: LiteStop[] }>('/api/stops').then((r) => r.stops),
  stopDetail: (id: string) => request<StopDetail>(`/api/stops/${encodeURIComponent(id)}`),
};
