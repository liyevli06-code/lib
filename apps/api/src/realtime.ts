/**
 * Real vaxt avtobus izləmə üçün provayder interfeysi.
 * Hazırda Bakı üçün rəsmi, açıq və lisenziyalı real vaxt mənbəyi təsdiqlənməyib,
 * ona görə standart provayder "mövcud deyil" qaytarır. Mənbə təsdiqləndikdə yalnız
 * bu interfeysi həyata keçirmək kifayətdir.
 */
export interface VehiclePosition {
  vehicleId: string;
  lat: number;
  lon: number;
  updatedAt: string;
}

export type RealtimeResult =
  | { available: true; vehicles: VehiclePosition[] }
  | { available: false; reason: string };

export interface RealtimeProvider {
  vehiclesForRoute(routeId: string): Promise<RealtimeResult>;
}

export class NoRealtimeProvider implements RealtimeProvider {
  async vehiclesForRoute(): Promise<RealtimeResult> {
    return {
      available: false,
      reason:
        'Real vaxt məlumat mənbəyi qoşulmayıb: rəsmi açıq və lisenziyalı API təsdiqlənməyib.',
    };
  }
}
