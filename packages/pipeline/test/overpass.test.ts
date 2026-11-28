import { describe, expect, it, vi } from 'vitest';
import { fetchOverpass } from '../src/overpass';

const ok = () => new Response(JSON.stringify({ elements: [] }), { status: 200 });

describe('fetchOverpass', () => {
  it('birinci server işləməsə növbətiyə keçir', async () => {
    const f = vi.fn(async (url: string | URL | Request) =>
      String(url).includes('a.test') ? new Response('x', { status: 503 }) : ok(),
    ) as unknown as typeof fetch;
    const res = await fetchOverpass(['https://a.test', 'https://b.test'], 'q', f, 0);
    expect(res.elements).toEqual([]);
    expect(f).toHaveBeenCalledTimes(3); // a ×2 (503), b ×1
  });

  it('hamısı uğursuzdursa səbəbləri ilə xəta atır', async () => {
    const f = vi.fn(async () => {
      throw Object.assign(new TypeError('fetch failed'), { cause: { code: 'ECONNREFUSED' } });
    }) as unknown as typeof fetch;
    await expect(fetchOverpass(['https://a.test'], 'q', f, 0)).rejects.toThrow(/ECONNREFUSED/);
  });
});
