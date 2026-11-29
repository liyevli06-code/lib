import { TransitIndex } from '@smartroute/core';
import { beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from '../src/app';
import { loadConfig } from '../src/config';
import type { Dataset } from '../src/dataset';
import { PhotonProvider } from '../src/places/photon';
import { PlacesService } from '../src/places/service';
import { NoRealtimeProvider } from '../src/realtime';
// YALNIZ TEST: uydurma şəbəkə
import { testNetwork } from '../../../packages/core/test/fixture';

/** YALNIZ TEST: Photon formatında uydurma cavab. */
function fakeFetch(): typeof fetch {
  return (async () =>
    new Response(
      JSON.stringify({
        features: [
          {
            geometry: { coordinates: [49.85, 40.4] },
            properties: { name: 'Test universiteti', osm_key: 'amenity', osm_value: 'university', osm_type: 'W', osm_id: 1, district: 'Test rayonu', city: 'Bakı' },
          },
        ],
      }),
      { status: 200 },
    )) as unknown as typeof fetch;
}

async function make(withDataset: boolean) {
  const network = testNetwork();
  const dataset: Dataset | null = withDataset
    ? {
        network,
        index: new TransitIndex(network),
        changes: null,
        routeById: new Map(network.routes.map((r) => [r.id, r])),
      }
    : null;
  return buildApp({
    config: loadConfig({}),
    dataset,
    places: new PlacesService(new PhotonProvider('http://geo.test', 'test', fakeFetch()), null, null),
    realtime: new NoRealtimeProvider(),
  });
}

describe('API (dataset var)', () => {
  let app: Awaited<ReturnType<typeof make>>;
  beforeAll(async () => {
    app = await make(true);
  });

  it('health', async () => {
    const res = await app.inject('/api/health');
    expect(res.json()).toEqual({ ok: true, datasetLoaded: true });
  });

  it('meta real vaxtın olmadığını açıq göstərir', async () => {
    const res = await app.inject('/api/meta');
    expect(res.statusCode).toBe(200);
    expect(res.json().realtime.available).toBe(false);
  });

  it('marşrut hesablayır', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/route',
      payload: { from: { lat: 40.0, lon: 49.0005 }, to: { lat: 40.0, lon: 49.0195 } },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().itineraries.length).toBeGreaterThan(0);
    expect(res.json().assumptions.length).toBeGreaterThan(0);
  });

  it('Bakıdan kənar nöqtəni rədd edir', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/route',
      payload: { from: { lat: 51.5, lon: -0.1 }, to: { lat: 40.0, lon: 49.0 } },
    });
    expect(res.statusCode).toBe(422);
  });

  it('yaxın dayanacaqları qaytarır', async () => {
    const res = await app.inject('/api/stops/nearby?lat=40.0&lon=49.0&radius=300');
    expect(res.json().stops[0].stop.id).toBe('A');
  });

  it('dayanacaq siyahısı və detalı (marşrutlar, istiqamət, dürüst gəliş məlumatı)', async () => {
    const list = await app.inject('/api/stops');
    expect(list.json().stops).toHaveLength(5);
    const res = await app.inject('/api/stops/C');
    const body = res.json();
    expect(body.stop.id).toBe('C');
    expect(body.routes.map((r: { ref: string }) => r.ref)).toEqual(['1', '2']);
    expect(body.routes[0].isTerminal).toBe(true); // C — 1 nömrəli marşrutun son dayanacağıdır
    expect(body.arrivals.realtime.available).toBe(false);
    expect(body.arrivals.realtime.reason).toMatch(/məlumat yoxdur/);
    expect(body.arrivals.scheduleAvailable).toBe(true); // yalnız R2-nin intervalı test üçün verilib
    expect((await app.inject('/api/stops/NOPE')).statusCode).toBe(404);
  });

  it('arrivals: planlaşdırılmış məlumat canlı kimi təqdim edilmir', async () => {
    const res = await app.inject('/api/arrivals?stopId=A');
    const b = res.json();
    expect(b.realtime.available).toBe(false);
    expect(b.scheduled[0].intervalMin).toBeNull();
    expect((await app.inject('/api/arrivals')).statusCode).toBe(400);
  });

  it('marşrut detalı dayanacaqları sıra ilə qaytarır', async () => {
    const res = await app.inject('/api/routes/r1');
    expect(res.json().stops.map((s: { id: string }) => s.id)).toEqual(['A', 'B', 'C']);
  });

  it('təkliflər: qısa sorğunu rədd edir, kateqoriya və ünvanla qaytarır', async () => {
    expect((await app.inject('/api/places/suggest?q=a')).statusCode).toBe(400);
    const ok = await app.inject('/api/places/suggest?q=test');
    const first = ok.json().results[0];
    expect(first.name).toBe('Test universiteti');
    expect(first.category).toBe('university');
    expect(first.address).toBe('Test rayonu, Bakı');
  });
});

describe('API (dataset yoxdur)', () => {
  it('uydurma məlumat vermir, 503 qaytarır', async () => {
    const app = await make(false);
    const res = await app.inject({
      method: 'POST',
      url: '/api/route',
      payload: { from: { lat: 40.0, lon: 49.0 }, to: { lat: 40.0, lon: 49.02 } },
    });
    expect(res.statusCode).toBe(503);
    expect(res.json().error).toBe('dataset_missing');
  });
});
