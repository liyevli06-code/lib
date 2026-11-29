/**
 * Ümumi tiplər. Qayda: məlumat yoxdursa dəyər `null` olur — heç vaxt uydurulmur.
 * UI `null` dəyərləri "məlumat yoxdur" kimi göstərməlidir.
 */

export interface LatLon {
  lat: number;
  lon: number;
}

/** true / false / null (məlumat yoxdur) */
export type Tri = boolean | null;

export interface Stop {
  id: string;
  name: string | null;
  lat: number;
  lon: number;
  wheelchair: Tri;
}

export interface RouteSchedule {
  /** Avtobuslar arası interval (dəq). Mənbədə yoxdursa null. */
  intervalMin: number | null;
  /** Mənbədəki iş saatları mətni (məs. OSM opening_hours). Yoxdursa null. */
  openingHours: string | null;
}

export interface Route {
  /** Unikal id (istiqamət daxil). Məs. OSM relation id. */
  id: string;
  /** Avtobus nömrəsi, məs. "125" */
  ref: string;
  name: string | null;
  from: string | null;
  to: string | null;
  operator: string | null;
  /** Dayanacaqlar sırası ilə (Stop.id) */
  stopIds: string[];
  /** Real yol xətti: seqmentlər, hər nöqtə [lon, lat]. Yoxdursa null. */
  shape: [number, number][][] | null;
  /** Gediş haqqı (AZN). Yalnız mənbəsi göstərilmiş təsdiqli dəyər. */
  fareAzn: number | null;
  fareSource: string | null;
  wheelchair: Tri;
  schedule: RouteSchedule;
}

export interface DatasetSource {
  name: string;
  url: string;
  license: string;
}

export interface DatasetCoverage {
  routesWithFare: number;
  routesWithSchedule: number;
  routesWithShape: number;
  stopsWithWheelchair: number;
  stopsWithName: number;
}

export interface DatasetMeta {
  city: string;
  generatedAt: string;
  sources: DatasetSource[];
  counts: { stops: number; routes: number };
  coverage: DatasetCoverage;
}

export interface Network {
  meta: DatasetMeta;
  stops: Stop[];
  routes: Route[];
}

export type Variant = 'fastest' | 'least_walk' | 'fewest_transfers' | 'comfort';

export interface PlacePoint extends LatLon {
  name?: string | null;
}

export interface WalkLeg {
  type: 'walk';
  from: PlacePoint;
  to: PlacePoint;
  distanceM: number;
  durationMin: number;
  /** Piyada məsafə/müddət düz xətt × əmsalla təxmin edilir (real piyada yolu deyil). */
  estimated: true;
}

export interface RideLeg {
  type: 'ride';
  routeId: string;
  routeRef: string;
  routeName: string | null;
  boardStop: Stop;
  alightStop: Stop;
  /** Avtobusda keçiləcək dayanacaq sayı (minilən dayanacaq daxil deyil). */
  stopsCount: number;
  /** Mindiyi və düşdüyü dayanacaq daxil, sıra ilə */
  stops: Stop[];
  rideMin: number;
  waitMin: number;
  /** true: gözləmə vaxtı cədvəl olmadığı üçün qəbul edilmiş dəyərdir */
  waitAssumed: boolean;
  fareAzn: number | null;
}

export type Leg = WalkLeg | RideLeg;

export interface Itinerary {
  id: string;
  tags: Variant[];
  legs: Leg[];
  totalMin: number;
  walkM: number;
  transfers: number;
  /** Bütün mərhələlərin haqqı məlumdursa cəm, əks halda null */
  fareAzn: number | null;
  /** Bəzi marşrutların haqqı məlum deyil */
  fareComplete: boolean;
}

export interface WalkOnly {
  distanceM: number;
  durationMin: number;
}

export interface SearchOptions {
  accessibleOnly?: boolean;
}

export interface SearchResult {
  itineraries: Itinerary[];
  /** Avtobus dəyişmədən (birbaşa) marşrut var */
  hasDirect: boolean;
  walkOnly: WalkOnly | null;
  /** İstifadəçiyə göstərilməli qəbul edilmiş fərziyyələr */
  assumptions: string[];
  /** Məlumat çatışmazlığı və s. haqqında izahlar */
  notes: string[];
}

/** Ünvan axtarışı təklifi (autocomplete). */
export type PlaceCategory =
  | 'university'
  | 'school'
  | 'metro'
  | 'bus_stop'
  | 'train'
  | 'airport'
  | 'mall'
  | 'street'
  | 'hospital'
  | 'park'
  | 'hotel'
  | 'food'
  | 'government'
  | 'landmark'
  | 'building'
  | 'place';

export interface PlaceSuggestion {
  id: string;
  name: string;
  /** Tam ünvan (küçə, rayon, şəhər) — ad təkrarlanmır */
  address: string;
  category: PlaceCategory;
  categoryLabel: string;
  lat: number;
  lon: number;
}
