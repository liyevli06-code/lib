import { describe, expect, it } from 'vitest';
import { fmtHHMM, nextPasses, parseSchedules } from '../src/schedule';

describe('cədvəl', () => {
  it('mənbəsiz qeydi rədd edir', () => {
    expect(() => parseSchedules({ routes: { '1': { times: ['06:00'] } } })).toThrow(/source/);
  });
  it('boş fayl heç nə uydurmur', () => {
    expect(parseSchedules({ routes: {} })).toEqual({});
  });
  it('times: ilk dayanacaq çıxışı + yol vaxtı, vaxtı keçənləri atır', () => {
    const e = parseSchedules({ routes: { '1': { source: 'https://x.az', times: ['14:30', '14:50', '15:10'] } } })['1'];
    expect(nextPasses(e, 5, 14 * 60 + 52, 2)).toEqual(['14:55', '15:15']);
  });
  it('headway: first/last/interval', () => {
    const e = parseSchedules({ routes: { '2': { source: 'https://x.az', first: '06:00', last: '07:00', headwayMin: 20 } } })['2'];
    expect(nextPasses(e, 0, 6 * 60 + 5, 3)).toEqual(['06:20', '06:40', '07:00']);
  });
  it('gecə yarısını keçəndə ertəsi günün ilk reysi', () => {
    const e = parseSchedules({ routes: { '3': { source: 'https://x.az', times: ['06:00'] } } })['3'];
    expect(nextPasses(e, 0, 23 * 60, 1)).toEqual(['06:00']);
    expect(fmtHHMM(1440 + 5)).toBe('00:05');
  });
});
