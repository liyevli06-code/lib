import { describe, expect, it } from 'vitest';
import { buildNetwork, parseIntervalMin, validateFares } from '../src/build-network';
import { diffNetworks } from '../src/diff';
import type { OverpassResponse } from '../src/overpass';

/** YALNIZ TEST: Overpass formatında uydurma cavab. */
const sample: OverpassResponse = {
  elements: [
    { type: 'node', id: 1, lat: 40.1, lon: 49.8, tags: { name: 'Bir', wheelchair: 'yes' } },
    { type: 'node', id: 2, lat: 40.11, lon: 49.81, tags: { 'name:az': 'İki', wheelchair: 'limited' } },
    { type: 'node', id: 3, lat: 40.12, lon: 49.82 },
    {
      type: 'way',
      id: 10,
      geometry: [
        { lat: 40.1, lon: 49.8 },
        { lat: 40.12, lon: 49.82 },
      ],
    },
    {
      type: 'relation',
      id: 100,
      tags: { type: 'route', route: 'bus', ref: '7', interval: '12', wheelchair: 'no' },
      members: [
        { type: 'node', ref: 1, role: 'platform' },
        { type: 'node', ref: 2, role: 'platform' },
        { type: 'node', ref: 3, role: 'platform' },
        { type: 'way', ref: 10, role: '' },
      ],
    },
    {
      type: 'relation',
      id: 101,
      tags: { type: 'route', route: 'bus' },
      members: [{ type: 'node', ref: 1, role: 'stop' }],
    },
  ],
};

describe('buildNetwork', () => {
  it('OSM-dən marşrut və dayanacaqları çıxarır, çatışmayanı null saxlayır', () => {
    const { network, report } = buildNetwork(sample, {}, new Date('2026-01-01T00:00:00Z'));
    expect(network.routes).toHaveLength(1);
    expect(report.skippedRoutes).toHaveLength(1);
    const r = network.routes[0];
    expect(r.ref).toBe('7');
    expect(r.stopIds).toEqual(['n1', 'n2', 'n3']);
    expect(r.fareAzn).toBeNull();
    expect(r.schedule.intervalMin).toBe(12);
    expect(r.wheelchair).toBe(false);
    expect(r.shape).toHaveLength(1);
    const byId = Object.fromEntries(network.stops.map((s) => [s.id, s]));
    expect(byId.n1.wheelchair).toBe(true);
    expect(byId.n2.wheelchair).toBeNull();
    expect(byId.n2.name).toBe('İki');
    expect(byId.n3.name).toBeNull();
  });

  it('təsdiqli haqqı mənbə ilə birlikdə birləşdirir', () => {
    const fares = validateFares({ routes: { '7': { fareAzn: 0.6, source: 'https://example.org/x' } } });
    const { network } = buildNetwork(sample, fares);
    expect(network.routes[0].fareAzn).toBe(0.6);
    expect(network.routes[0].fareSource).toBe('https://example.org/x');
  });

  it('mənbəsiz haqqı rədd edir', () => {
    expect(() => validateFares({ routes: { '7': { fareAzn: 0.6 } } })).toThrow();
  });
});

describe('parseIntervalMin', () => {
  it('formatları anlayır', () => {
    expect(parseIntervalMin('10')).toBe(10);
    expect(parseIntervalMin('00:15:00')).toBe(15);
    expect(parseIntervalMin('tez-tez')).toBeNull();
    expect(parseIntervalMin(undefined)).toBeNull();
  });
});

describe('diffNetworks', () => {
  it('dəyişiklikləri tapır', () => {
    const a = buildNetwork(sample).network;
    const b = buildNetwork(sample).network;
    b.routes[0].stopIds = ['n1', 'n3'];
    const d = diffNetworks(a, b);
    expect(d.changed).toHaveLength(1);
    expect(d.added).toHaveLength(0);
    b.routes = [];
    expect(diffNetworks(a, b).removed).toHaveLength(1);
  });
});
