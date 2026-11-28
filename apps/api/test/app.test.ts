import { TransitIndex } from '@smartroute/core';
import { beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from '../src/app';
import { loadConfig } from '../src/config';
import type { Dataset } from '../src/dataset';
import { Geocoder } from '../src/geocode';
import { NoRealtimeProvider } from '../src/realtime';
// YALNIZ TEST: uydurma şəbəkə
import { testNetwork } from '../../../packages/core/test/fixture';

function fakeFetch(): typeof fetch {
  return (async () =>
    new Response(JSON.stringify([{ display_name: 'Test ünvan', lat: '40.0', lon: '49.0', type: 'x' }]), {
      status: 200,
    })) as unknown as typeof fetch;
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
    geocoder: new Geocoder('http://geo.test', 'test', fakeFetch()),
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

  it('geocode işləyir və qısa sorğunu rədd edir', async () => {
    expect((await app.inject('/api/geocode?q=ab')).statusCode).toBe(400);
    const ok = await app.inject('/api/geocode?q=28 May');
    expect(ok.json().results[0].name).toBe('Test ünvan');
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
