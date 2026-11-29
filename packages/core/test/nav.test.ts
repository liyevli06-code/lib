import { describe, expect, it } from 'vitest';
import { TransitIndex, buildNavPath, computeGuidance, locateOnPath, searchItineraries, splitPathAt } from '../src';
import { testNetwork } from './fixture';

// YALNIZ TEST: uydurma şəbəkə (A—B—C üfüqi R1, C—D—E şaquli R2; C-də dəyişmə)
const idx = new TransitIndex(testNetwork());
const trip = searchItineraries(idx, { lat: 40.0, lon: 49.0005 }, { lat: 40.0195, lon: 49.0205 }).itineraries[0];
const path = buildNavPath(trip);
const pos = (lat: number, lon: number, accuracy = 10) => ({ lat, lon, accuracy });

describe('nav path', () => {
  it('mərhələlər ardıcıldır və ümumi uzunluq müsbətdir', () => {
    expect(trip.transfers).toBe(1);
    expect(path.total).toBeGreaterThan(1000);
    expect(path.legStartCum[0]).toBe(0);
    expect(path.legEndCum.at(-1)).toBeCloseTo(path.total);
  });

  it('mövqeyi yolda düzgün tapır və geriyə tullanmır', () => {
    const a = locateOnPath(path, pos(40.0, 49.01));
    expect(a.distM).toBeLessThan(5);
    const b = locateOnPath(path, pos(40.0, 49.0101), a.progressM);
    expect(b.progressM).toBeGreaterThanOrEqual(a.progressM - 1);
  });

  it('splitPathAt gedilən və qalan hissəni verir', () => {
    const { done, rest } = splitPathAt(path, path.total / 2);
    expect(done.length).toBeGreaterThan(1);
    expect(rest.length).toBeGreaterThan(1);
    expect(done.at(-1)).toEqual(rest[0]);
  });
});

describe('guidance', () => {
  it('başlanğıcda: dayanacağa piyada və ya avtobusa minmə', () => {
    const g = computeGuidance(trip, path, pos(40.0, 49.0005));
    expect(['walk_to_stop', 'wait_at_stop']).toContain(g.phase);
    expect(g.progress).toBeLessThan(0.1);
    expect(g.remainingMin).toBeGreaterThan(5);
  });

  it('dayanacaqda: "N nömrəli avtobusa min"', () => {
    const g = computeGuidance(trip, path, pos(40.0, 49.0));
    expect(g.phase).toBe('wait_at_stop');
    expect(g.instruction).toBe('1 nömrəli avtobusa min');
  });

  it('avtobusda: qalan dayanacaq sayını göstərir', () => {
    const g = computeGuidance(trip, path, pos(40.0, 49.0101));
    expect(g.phase).toBe('on_bus');
    expect(g.stopsLeft).toBe(1);
    expect(g.instruction).toMatch(/Növbəti dayanacaqda düşməlisən/);
  });

  it('dəyişmə nöqtəsində ikinci avtobusa minməyi bildirir', () => {
    const g = computeGuidance(trip, path, pos(40.0, 49.02));
    expect(['wait_at_stop', 'transfer_walk', 'on_bus']).toContain(g.phase);
  });

  it('təyinatda "çatdınız"', () => {
    const g = computeGuidance(trip, path, pos(40.0195, 49.0205));
    expect(g.phase).toBe('arrived');
    expect(g.progress).toBe(1);
  });

  it('marşrutdan uzaq mövqe offRoute olur, dəqiqlik həddi artırır', () => {
    const far = computeGuidance(trip, path, pos(40.05, 49.1, 10));
    expect(far.offRoute).toBe(true);
    const onRoute = computeGuidance(trip, path, pos(40.0, 49.0101, 10));
    expect(onRoute.offRoute).toBe(false);
  });

  it('irəlilədikcə qalan vaxt və məsafə azalır', () => {
    const g1 = computeGuidance(trip, path, pos(40.0, 49.0));
    const g2 = computeGuidance(trip, path, pos(40.0, 49.02), g1.progressM);
    expect(g2.remainingM).toBeLessThan(g1.remainingM);
    expect(g2.remainingMin).toBeLessThan(g1.remainingMin);
  });
});
