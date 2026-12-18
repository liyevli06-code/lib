import type { Network } from '@smartroute/core';
import { describe, expect, it } from 'vitest';
import { assertPlausible } from '../src/sanity';

const net = (routes: number, stops: number) => ({ meta: { counts: { routes, stops } } }) as unknown as Network;

describe('assertPlausible', () => {
  it('ilk dəfə (əvvəlki yoxdur) keçir', () => expect(() => assertPlausible(null, net(5, 50))).not.toThrow());
  it('kiçik dəyişiklik keçir', () => expect(() => assertPlausible(net(367, 1775), net(360, 1760))).not.toThrow());
  it('kəskin azalma rədd edilir (367 → 10 marşrut)', () =>
    expect(() => assertPlausible(net(367, 1775), net(10, 148))).toThrow(/şübhəlidir/));
});
