/**
 * Mənbələrdə olmayan, lakin hesablama üçün lazım olan fərziyyələr.
 * Bunlar REAL məlumat deyil — nəticədə həmişə "təxmini" kimi göstərilir.
 */
export interface Assumptions {
  walkSpeedKmh: number;
  /** Düz xətt məsafəsini real piyada yoluna çevirən əmsal */
  walkDetourFactor: number;
  busSpeedKmh: number;
  /** Dayanacaqlar arası düz xətt məsafəni real yola çevirən əmsal */
  rideDetourFactor: number;
  /** Cədvəl/interval məlum olmayanda orta gözləmə (dəq) */
  assumedWaitMin: number;
  maxWalkToStopM: number;
  maxTransferWalkM: number;
  walkOnlyMaxM: number;
}

export const DEFAULT_ASSUMPTIONS: Assumptions = {
  walkSpeedKmh: 4.8,
  walkDetourFactor: 1.3,
  busSpeedKmh: 18,
  rideDetourFactor: 1.2,
  assumedWaitMin: 6,
  maxWalkToStopM: 800,
  maxTransferWalkM: 400,
  walkOnlyMaxM: 1500,
};

export function describeAssumptions(a: Assumptions): string[] {
  return [
    `Piyada məsafə düz xətt məsafəsinin ×${a.walkDetourFactor} qədəri, sürət ${a.walkSpeedKmh} km/saat kimi təxmin edilir (real piyada yolu hesablanmır).`,
    `Avtobusun orta sürəti ${a.busSpeedKmh} km/saat qəbul edilib — rəsmi hərəkət cədvəli və real vaxt məlumatı yoxdur.`,
    `Avtobusun intervalı məlum olmayan marşrutlarda gözləmə vaxtı ${a.assumedWaitMin} dəq. qəbul edilib.`,
  ];
}
