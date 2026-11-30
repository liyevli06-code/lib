import { describe, expect, it } from 'vitest';
import { snapRideToShape } from '../src';

describe('snapRideToShape', () => {
  const stops = [
    { lat: 40.0, lon: 49.0 },
    { lat: 40.0, lon: 49.02 },
  ];
  // yol xətti əyri: düz xəttə uyğun deyil
  const shape: [number, number][][] = [
    [[49.0, 40.0], [49.005, 40.003]],
    [[49.005, 40.003], [49.015, 40.003], [49.02, 40.0]],
  ];

  it('yol xətti varsa dayanacaqları onun boyunca birləşdirir', () => {
    const out = snapRideToShape(shape, stops);
    expect(out.length).toBeGreaterThan(2);
    expect(out.some((p) => Math.abs(p.lat - 40.003) < 1e-6)).toBe(true);
    expect(out[0]).toEqual(stops[0]);
    expect(out[out.length - 1]).toEqual(stops[1]);
  });

  it('yol xətti yoxdursa dayanacaqlar arası düz xətt qalır', () => {
    expect(snapRideToShape(null, stops)).toEqual(stops);
  });

  it('dayanacaq yol xəttindən uzaqdırsa uydurma yol çəkmir', () => {
    const far = [{ lat: 40.05, lon: 49.1 }, { lat: 40.05, lon: 49.12 }];
    expect(snapRideToShape(shape, far)).toEqual(far);
  });
});
