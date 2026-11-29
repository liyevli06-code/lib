import { describe, expect, it } from 'vitest';
import { TransitIndex, searchItineraries } from '../src';
import { testNetwork } from './fixture';

const near = (lat: number, lon: number) => ({ lat, lon });

describe('searchItineraries', () => {
  const index = new TransitIndex(testNetwork());

  it('bir avtobusla birbaşa marşrut tapır', () => {
    const res = searchItineraries(index, near(40.0, 49.0005), near(40.0, 49.0195));
    expect(res.itineraries.length).toBeGreaterThan(0);
    const best = res.itineraries[0];
    const rides = best.legs.filter((l) => l.type === 'ride');
    expect(rides).toHaveLength(1);
    expect(best.transfers).toBe(0);
    if (rides[0].type === 'ride') {
      expect(rides[0].routeRef).toBe('1');
      expect(rides[0].stopsCount).toBe(2);
      expect(rides[0].waitAssumed).toBe(true);
    }
  });

  it('dəyişmə ilə marşrut tapır və haqqı cəmləyir', () => {
    const res = searchItineraries(index, near(40.0, 49.0005), near(40.0195, 49.0205));
    const it = res.itineraries[0];
    expect(it.transfers).toBe(1);
    expect(it.fareComplete).toBe(true);
    expect(it.fareAzn).toBeCloseTo(1.2);
    const refs = it.legs.flatMap((l) => (l.type === 'ride' ? [l.routeRef] : []));
    expect(refs).toEqual(['1', '2']);
  });

  it('interval məlumdursa gözləmə fərziyyə deyil', () => {
    const res = searchItineraries(index, near(40.0, 49.0205), near(40.0195, 49.0205));
    const ride = res.itineraries[0].legs.find((l) => l.type === 'ride');
    expect(ride && ride.type === 'ride' && ride.waitAssumed).toBe(false);
    expect(ride && ride.type === 'ride' && ride.waitMin).toBe(5);
  });

  it('haqqı məlum olmayanda null qaytarır (uydurmur)', () => {
    const net = testNetwork();
    net.routes[0].fareAzn = null;
    const res = searchItineraries(new TransitIndex(net), near(40.0, 49.0005), near(40.0, 49.0195));
    expect(res.itineraries[0].fareAzn).toBeNull();
    expect(res.itineraries[0].fareComplete).toBe(false);
  });

  it('əlçatanlıq məlumatı yoxdursa nəticə qaytarmır və izah verir', () => {
    const net = testNetwork();
    net.stops.forEach((s) => (s.wheelchair = null));
    const res = searchItineraries(new TransitIndex(net), near(40.0, 49.0005), near(40.0, 49.0195), {
      accessibleOnly: true,
    });
    expect(res.itineraries).toHaveLength(0);
    expect(res.notes.join(' ')).toMatch(/əlçatan/);
  });

  it('uzaq nöqtə üçün izah qeydi verir', () => {
    const res = searchItineraries(index, near(41.5, 50.5), near(40.0, 49.0195));
    expect(res.itineraries).toHaveLength(0);
    expect(res.notes.length).toBeGreaterThan(0);
  });

  it('qısa məsafədə yalnız piyada variantını göstərir', () => {
    const res = searchItineraries(index, near(40.0, 49.0), near(40.0, 49.001));
    expect(res.walkOnly).not.toBeNull();
  });
});

describe('birbaşa və alternativ marşrutlar', () => {
  const idx2 = new TransitIndex(testNetwork());
  it('hasDirect doğru göstərilir', () => {
    const direct = searchItineraries(idx2, near(40.0, 49.0005), near(40.0, 49.0195));
    expect(direct.hasDirect).toBe(true);
    const transfer = searchItineraries(idx2, near(40.0, 49.0005), near(40.0195, 49.0205));
    expect(transfer.hasDirect).toBe(false);
  });

  it('eyni xətti ikinci avtobus da keçirsə, hər iki birbaşa seçim göstərilir', () => {
    const net = testNetwork();
    net.routes.push({ ...net.routes[0], id: 'r3', ref: '3', stopIds: ['A', 'B', 'C'] });
    const res = searchItineraries(new TransitIndex(net), near(40.0, 49.0005), near(40.0, 49.0195));
    const refs = res.itineraries.filter((i) => i.transfers === 0).map((i) => (i.legs.find((l) => l.type === 'ride') as { routeRef: string }).routeRef);
    expect(refs.sort()).toEqual(['1', '3']);
  });

  it('hər variant üçün etiket verilir', () => {
    const res = searchItineraries(idx2, near(40.0, 49.0005), near(40.0195, 49.0205));
    const tags = res.itineraries.flatMap((i) => i.tags);
    expect(tags).toEqual(expect.arrayContaining(['fastest', 'least_walk', 'fewest_transfers', 'comfort']));
  });
});

describe('piyada hissələri', () => {
  it('ardıcıl iki piyada hissəsi olmur', () => {
    const idx = new TransitIndex(testNetwork());
    for (const [a, b] of [
      [near(40.0, 49.0), near(40.02, 49.021)],
      [near(40.0005, 49.0), near(40.0195, 49.0205)],
      [near(40.001, 49.002), near(40.0, 49.0195)],
    ]) {
      for (const it of searchItineraries(idx, a, b).itineraries) {
        it.legs.forEach((l, i) => expect(l.type === 'walk' && it.legs[i + 1]?.type === 'walk').toBe(false));
      }
    }
  });
});
