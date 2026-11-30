import cors from '@fastify/cors';
import rateLimit from '@fastify/rate-limit';
import { searchItineraries } from '@smartroute/core';
import Fastify, { type FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { Config } from './config';
import type { Dataset } from './dataset';
import type { PlacesService } from './places/service';
import type { RealtimeProvider } from './realtime';
import { bakuMinutesNow, nextPasses } from './schedule';

export interface AppDeps {
  config: Config;
  dataset: Dataset | null;
  places: PlacesService;
  realtime: RealtimeProvider;
}

/** İlk mərhələ yalnız Bakı və ətrafıdır. Yeni şəhər əlavə etmək üçün bu siyahı genişləndirilir. */
const SUPPORTED_AREA = { minLat: 40.0, maxLat: 41.0, minLon: 49.0, maxLon: 51.0 };

const point = z.object({
  lat: z.number().min(-90).max(90),
  lon: z.number().min(-180).max(180),
  name: z.string().max(300).nullish(),
});

const routeBody = z.object({
  from: point,
  to: point,
  accessibleOnly: z.boolean().optional(),
});

const nearbyQuery = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lon: z.coerce.number().min(-180).max(180),
  radius: z.coerce.number().min(50).max(1500).default(500),
});

const inArea = (p: { lat: number; lon: number }) =>
  p.lat >= SUPPORTED_AREA.minLat &&
  p.lat <= SUPPORTED_AREA.maxLat &&
  p.lon >= SUPPORTED_AREA.minLon &&
  p.lon <= SUPPORTED_AREA.maxLon;

export async function buildApp(deps: AppDeps): Promise<FastifyInstance> {
  const { config, dataset, places, realtime } = deps;
  const app = Fastify({ logger: false });

  await app.register(cors, { origin: config.corsOrigin });
  await app.register(rateLimit, { max: 120, timeWindow: '1 minute' });

  const missing = (reply: { code: (n: number) => { send: (b: unknown) => unknown } }) =>
    reply.code(503).send({
      error: 'dataset_missing',
      message:
        'Nəqliyyat məlumat bazası yüklənməyib. Əvvəlcə `npm run data:build` ilə real məlumatı çəkin (README-ə bax).',
    });

  app.get('/api/health', async () => ({ ok: true, datasetLoaded: dataset !== null }));

  app.get('/api/meta', async (_req, reply) => {
    if (!dataset) return missing(reply);
    const ageDays = Math.floor(
      (Date.now() - new Date(dataset.network.meta.generatedAt).getTime()) / 86_400_000,
    );
    return {
      ...dataset.network.meta,
      ageDays,
      changes: dataset.changes,
      realtime: await realtime.vehiclesForRoute(''),
    };
  });

  app.get('/api/places/suggest', async (req, reply) => {
    const q = z.string().trim().min(2).max(120).safeParse((req.query as { q?: string }).q);
    if (!q.success) return reply.code(400).send({ error: 'bad_query', message: 'Ən azı 2 simvol daxil edin.' });
    try {
      reply.header('Cache-Control', 'public, max-age=300');
      return { results: await places.suggest(q.data) };
    } catch {
      return reply
        .code(502)
        .send({ error: 'geocoder_unavailable', message: 'Ünvan axtarışı müvəqqəti əlçatan deyil. Bir az sonra yenidən cəhd edin.' });
    }
  });

  app.get('/api/reverse', async (req, reply) => {
    const p = z.object({ lat: z.coerce.number(), lon: z.coerce.number() }).safeParse(req.query);
    if (!p.success) return reply.code(400).send({ error: 'bad_query' });
    return { name: await places.reverse(p.data.lat, p.data.lon) };
  });

  app.post('/api/route', async (req, reply) => {
    if (!dataset) return missing(reply);
    const body = routeBody.safeParse(req.body);
    if (!body.success) return reply.code(400).send({ error: 'bad_request', issues: body.error.issues });
    const { from, to, accessibleOnly } = body.data;
    if (!inArea(from) || !inArea(to)) {
      return reply.code(422).send({
        error: 'unsupported_area',
        message: 'Hazırda yalnız Bakı şəhəri və ətrafı dəstəklənir.',
      });
    }
    return searchItineraries(dataset.index, from, to, { accessibleOnly });
  });

  app.get('/api/stops/nearby', async (req, reply) => {
    if (!dataset) return missing(reply);
    const q = nearbyQuery.safeParse(req.query);
    if (!q.success) return reply.code(400).send({ error: 'bad_query' });
    const { lat, lon, radius } = q.data;
    const near = dataset.index.nearbyStops({ lat, lon }, radius).slice(0, 25);
    return {
      stops: near.map(({ stop, index, distM }) => ({
        stop,
        distM: Math.round(distM),
        routes: dataset.index.stopRoutes[index].map(([r]) => {
          const route = dataset.index.routes[r];
          return {
            id: route.id,
            ref: route.ref,
            from: route.from,
            to: route.to,
            intervalMin: route.schedule.intervalMin,
            openingHours: route.schedule.openingHours,
          };
        }),
      })),
    };
  });

  app.get('/api/stops', async (_req, reply) => {
    if (!dataset) return missing(reply);
    reply.header('Cache-Control', 'public, max-age=3600');
    return {
      stops: dataset.index.stops.map((s) => ({ id: s.id, name: s.name, lat: s.lat, lon: s.lon })),
    };
  });

  const BUS_M_PER_MIN = (18 * 1000) / 60;
  const arrivalsFor = async (si: number) => {
    const { index } = dataset!;
    const entries = index.stopRoutes[si].map(([r, pos]) => ({ r, pos, route: index.routes[r] }));
    const rt = await realtime.vehiclesForRoute(entries[0]?.route.id ?? '');
    const nowMin = bakuMinutesNow();
    const table = dataset!.schedules ?? {};
    const scheduled = entries.map(({ r, pos, route }) => {
      const entry = table[route.ref];
      // ilk dayanacaqdan bu dayanacağa təxmini yol vaxtı (cədvəl çıxış saatlarına əlavə olunur)
      const offsetMin = (index.routeCum[r][pos] * index.cfg.rideDetourFactor) / BUS_M_PER_MIN;
      return {
        routeId: route.id,
        ref: route.ref,
        intervalMin: route.schedule.intervalMin,
        openingHours: route.schedule.openingHours,
        // yalnız mənbəsi göstərilmiş rəsmi cədvəl varsa; yoxdursa null ("məlumat yoxdur")
        nextPasses: entry ? nextPasses(entry, offsetMin, nowMin) : null,
        timetableSource: entry?.source ?? null,
      };
    });
    return {
      // Canlı gəlişlər: yalnız real mənbə qoşulduqda. Planlaşdırılmış məlumat heç vaxt canlı kimi göstərilmir.
      realtime: rt.available
        ? { available: true as const }
        : { available: false as const, reason: 'Canlı gəliş vaxtı haqqında məlumat yoxdur: rəsmi real vaxt mənbəyi qoşulmayıb.' },
      scheduled,
      scheduleAvailable: scheduled.some(
        (x) => x.nextPasses !== null || x.intervalMin !== null || x.openingHours !== null,
      ),
    };
  };

  app.get('/api/stops/:id', async (req, reply) => {
    if (!dataset) return missing(reply);
    const { id } = req.params as { id: string };
    const si = dataset.index.stopIndexById.get(id);
    if (si === undefined) return reply.code(404).send({ error: 'not_found', message: 'Dayanacaq tapılmadı.' });
    const { index } = dataset;
    const routes = index.stopRoutes[si].map(([r, pos]) => {
      const route = index.routes[r];
      const rs = index.routeStops[r];
      const last = index.stops[rs[rs.length - 1]];
      const next = pos + 1 < rs.length ? index.stops[rs[pos + 1]] : null;
      return {
        id: route.id,
        ref: route.ref,
        name: route.name,
        from: route.from,
        to: route.to,
        terminalStop: last.name,
        nextStop: next?.name ?? null,
        stopsAfter: rs.length - 1 - pos,
        isTerminal: pos === rs.length - 1,
        intervalMin: route.schedule.intervalMin,
        openingHours: route.schedule.openingHours,
        fareAzn: route.fareAzn,
      };
    });
    routes.sort((a, b) => a.ref.localeCompare(b.ref, 'az', { numeric: true }));
    return { stop: index.stops[si], routes, arrivals: await arrivalsFor(si) };
  });

  app.get('/api/arrivals', async (req, reply) => {
    if (!dataset) return missing(reply);
    const q = z.object({ stopId: z.string().min(1).max(60) }).safeParse(req.query);
    if (!q.success) return reply.code(400).send({ error: 'bad_query', message: 'stopId tələb olunur.' });
    const si = dataset.index.stopIndexById.get(q.data.stopId);
    if (si === undefined) return reply.code(404).send({ error: 'not_found', message: 'Dayanacaq tapılmadı.' });
    reply.header('Cache-Control', 'public, max-age=15');
    return { stopId: q.data.stopId, fetchedAt: new Date().toISOString(), ...(await arrivalsFor(si)) };
  });

  app.get('/api/routes/:id', async (req, reply) => {
    if (!dataset) return missing(reply);
    const { id } = req.params as { id: string };
    const route = dataset.routeById.get(id);
    if (!route) return reply.code(404).send({ error: 'not_found' });
    const stops = route.stopIds
      .map((sid) => dataset.index.stopIndexById.get(sid))
      .filter((i): i is number => i !== undefined)
      .map((i) => dataset.index.stops[i]);
    return { ...route, stops };
  });

  app.get('/api/realtime/:routeId', async (req) => {
    const { routeId } = req.params as { routeId: string };
    return realtime.vehiclesForRoute(routeId);
  });

  return app;
}
