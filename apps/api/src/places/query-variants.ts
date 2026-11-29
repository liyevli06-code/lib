/**
 * OSM-də adlar əsasən azərbaycan dilindədir ("Bakı Biznes Universiteti"). İstifadəçi ingiliscə
 * ("Baku Business University") yazanda tapılmaması üçün sorğunun azərbaycanca variantları qurulur.
 */
const WORDS: Record<string, string> = {
  baku: 'bakı',
  university: 'universiteti',
  universitet: 'universiteti',
  business: 'biznes',
  state: 'dövlət',
  engineering: 'mühəndislik',
  economic: 'iqtisad',
  economics: 'iqtisad',
  technical: 'texniki',
  medical: 'tibb',
  academy: 'akademiyası',
  institute: 'institutu',
  school: 'məktəb',
  hospital: 'xəstəxana',
  airport: 'hava limanı',
  stadium: 'stadionu',
  library: 'kitabxana',
  museum: 'muzey',
  theatre: 'teatr',
  theater: 'teatr',
  avenue: 'prospekti',
  boulevard: 'bulvarı',
  square: 'meydanı',
  mall: 'mall',
  hotel: 'otel',
  bazaar: 'bazar',
  market: 'bazar',
};

const PHRASES: [RegExp, string][] = [
  [/\brailway station\b|\btrain station\b/gi, 'dəmir yolu vağzalı'],
  [/\bbus station\b|\bbus terminal\b/gi, 'avtovağzal'],
  [/\bmetro station\b|\bsubway station\b/gi, 'metro'],
  [/\bshopping (mall|center|centre)\b/gi, 'ticarət mərkəzi'],
];

export function queryVariants(q: string): string[] {
  let phrased = q;
  for (const [re, to] of PHRASES) phrased = phrased.replace(re, to);
  const mapped = phrased
    .split(/\s+/)
    .map((w) => WORDS[w.toLowerCase()] ?? w)
    .join(' ');
  const out = new Set<string>();
  if (mapped.toLowerCase() !== q.toLowerCase()) out.add(mapped);
  // "ı/ə" əvəzinə latın hərfləri ilə yazılmış sorğular üçün sadə normallaşdırma
  const folded = mapped.replace(/\bbaki\b/gi, 'bakı');
  if (folded.toLowerCase() !== q.toLowerCase()) out.add(folded);
  return [...out].slice(0, 2);
}
