import cors from '@fastify/cors';
import rateLimit from '@fastify/rate-limit';
import { searchItineraries } from '@smartroute/core';
import Fastify, { type FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { Config } from './config';
import type { Dataset } from './dataset';
import type { Geocoder } from './geocode';
import type { RealtimeProvider } from './realtime';

export interface AppDeps {
  config: Config;
  dataset: Dataset | null;
  geocoder: Geocoder;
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
  const { config, dataset, geocoder, realtime } = deps;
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

  app.get('/api/geocode', async (req, reply) => {
    const q = z.string().trim().min(3).max(200).safeParse((req.query as { q?: string }).q);
    if (!q.success) return reply.code(400).send({ error: 'bad_query', message: 'Ən azı 3 simvol daxil edin.' });
    try {
      return { results: await geocoder.search(q.data) };
    } catch {
      return reply.code(502).send({ error: 'geocoder_unavailable', message: 'Ünvan axtarışı müvəqqəti əlçatan deyil.' });
    }
  });

  app.get('/api/reverse', async (req, reply) => {
    const p = z
      .object({ lat: z.coerce.number(), lon: z.coerce.number() })
      .safeParse(req.query);
    if (!p.success) return reply.code(400).send({ error: 'bad_query' });
    try {
      return { name: await geocoder.reverse(p.data.lat, p.data.lon) };
    } catch {
      return { name: null };
    }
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

  app.get('/api/routes/:id', async (req, reply) => {
    if (!dataset) return missing(reply);
    const { id } = req.params as { id: string };
    const route = dataset.routeById.get(id);
    if (!route) return reply.code(404).send({ error: 'not_found' });
    return route;
  });

  app.get('/api/realtime/:routeId', async (req) => {
    const { routeId } = req.params as { routeId: string };
    return realtime.vehiclesForRoute(routeId);
  });

  return app;
}
