import { describe, expect, it, vi } from 'vitest';
import { classify } from '../src/places/categories';
import { NominatimProvider } from '../src/places/nominatim';
import { PhotonProvider } from '../src/places/photon';
import { PlacesService } from '../src/places/service';

/** YALNIZ TEST: uydurma Photon cavabları. */
const feat = (name: string, lon: number, lat: number, extra: Record<string, unknown> = {}) => ({
  geometry: { coordinates: [lon, lat] },
  properties: { name, osm_type: 'N', osm_id: Math.floor(lon * 1000), city: 'Bakı', ...extra },
});
const respond = (features: unknown[]) =>
  vi.fn(async () => new Response(JSON.stringify({ features }), { status: 200 })) as unknown as typeof fetch & ReturnType<typeof vi.fn>;

describe('classify', () => {
  it('OSM etiketlərini kateqoriyaya çevirir', () => {
    expect(classify('amenity', 'university')).toBe('university');
    expect(classify('railway', 'subway')).toBe('metro');
    expect(classify('railway', 'station')).toBe('train');
    expect(classify('aeroway', 'aerodrome')).toBe('airport');
    expect(classify('shop', 'mall')).toBe('mall');
    expect(classify('highway', 'residential')).toBe('street');
    expect(classify('highway', 'bus_stop')).toBe('bus_stop');
    expect(classify(undefined, undefined)).toBe('place');
  });
});

describe('PhotonProvider', () => {
  it('Bakı sərhədindən kənar nəticələri atır, dublikatı silir', async () => {
    const f = respond([
      feat('Yer A', 49.85, 40.4),
      feat('Yer A', 49.85, 40.4), // dublikat
      feat('Başqa şəhər', 44.8, 41.7), // Bakıdan kənar
    ]);
    const out = await new PhotonProvider('http://x', 'ua', f).suggest({ q: 'yer', lat: 40.4, lon: 49.8, limit: 8 });
    expect(out.map((s) => s.name)).toEqual(['Yer A']);
    const url = String((f as unknown as ReturnType<typeof vi.fn>).mock.calls[0][0]);
    expect(url).toContain('bbox=');
    expect(url).toContain('lat=40.4');
  });

  it('küçə nəticəsində ünvanı ad təkrarı olmadan qurur', async () => {
    const f = respond([feat('Test küçəsi', 49.85, 40.4, { osm_key: 'highway', osm_value: 'residential', district: 'Test rayonu' })]);
    const [s] = await new PhotonProvider('http://x', 'ua', f).suggest({ q: 'test', lat: 40.4, lon: 49.8, limit: 8 });
    expect(s.category).toBe('street');
    expect(s.address).toBe('Test rayonu, Bakı');
  });
});

describe('PlacesService', () => {
  const mk = (f: typeof fetch, fallback: NominatimProvider | null = null) =>
    new PlacesService(new PhotonProvider('http://x', 'ua', f), fallback, null);

  it('eyni sorğunu keşləyir və paralel təkrarları birləşdirir', async () => {
    const f = respond([feat('Yer A', 49.85, 40.4)]);
    const svc = mk(f);
    await Promise.all([svc.suggest('Yer'), svc.suggest('yer  '), svc.suggest('YER')]);
    await svc.suggest('yer');
    expect(f).toHaveBeenCalledTimes(1);
  });

  it('kiril sorğuda Photon boş qaytarsa ehtiyat provayderə keçir', async () => {
    const photonFetch = respond([]);
    const nomFetch = vi.fn(
      async () =>
        new Response(
          JSON.stringify([{ osm_type: 'node', osm_id: 5, name: 'Тест', display_name: 'Тест, Баку', lat: '40.4', lon: '49.85', category: 'amenity', type: 'university' }]),
          { status: 200 },
        ),
    ) as unknown as typeof fetch;
    const svc = mk(photonFetch, new NominatimProvider('http://n', 'ua', nomFetch));
    const out = await svc.suggest('тест');
    expect(out[0].category).toBe('university');
    expect(nomFetch).toHaveBeenCalledTimes(1);
  });

  it('Photon xəta verəndə ehtiyata keçir, ikisi də xəta verərsə atır', async () => {
    const bad = vi.fn(async () => new Response('x', { status: 500 })) as unknown as typeof fetch;
    const svc = mk(bad, new NominatimProvider('http://n', 'ua', bad));
    await expect(svc.suggest('test')).rejects.toBeTruthy();
  });
});

describe('queryVariants / ingilis sorğu', () => {
  it('ingilis sözləri azərbaycanca variantlara çevirir', async () => {
    const { queryVariants } = await import('../src/places/query-variants');
    expect(queryVariants('Baku Business University')).toContain('bakı biznes universiteti');
    expect(queryVariants('baku airport')).toContain('bakı hava limanı');
    expect(queryVariants('Bakı Biznes Universiteti')).toEqual([]);
  });

  it('birinci sorğu boşdursa azərbaycanca variantla tapır (Photon 2-ci sorğu)', async () => {
    const f = vi.fn(async (url: string | URL | Request) => {
      const q = new URL(String(url)).searchParams.get('q');
      return new Response(
        JSON.stringify({ features: q === 'bakı biznes universiteti' ? [feat('Bakı Biznes Universiteti', 49.85, 40.4, { osm_key: 'amenity', osm_value: 'university' })] : [] }),
        { status: 200 },
      );
    }) as unknown as typeof fetch;
    const out = await new PlacesService(new PhotonProvider('http://x', 'ua', f), null, null).suggest('Baku Business University');
    expect(out[0].name).toBe('Bakı Biznes Universiteti');
    expect(out[0].category).toBe('university');
  });

  it('latın sorğuda da hamısı boşdursa Nominatim ehtiyatına keçir', async () => {
    const empty = vi.fn(async () => new Response(JSON.stringify({ features: [] }), { status: 200 })) as unknown as typeof fetch;
    const nom = vi.fn(async () => new Response(JSON.stringify([{ osm_type: 'way', osm_id: 9, name: 'Baku Business University', display_name: 'Baku Business University, Baku', lat: '40.4', lon: '49.85', category: 'amenity', type: 'university' }]), { status: 200 })) as unknown as typeof fetch;
    const svc = new PlacesService(new PhotonProvider('http://x', 'ua', empty), new NominatimProvider('http://n', 'ua', nom), null);
    expect((await svc.suggest('xyz university'))[0].name).toBe('Baku Business University');
  });
});
