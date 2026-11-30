import { fileURLToPath } from 'node:url';

export interface Config {
  port: number;
  host: string;
  datasetPath: string;
  changesPath: string;
  schedulesPath: string;
  corsOrigin: string[] | boolean;
  /** Photon (əsas) və Nominatim (ehtiyat) ünvanları; istifadə siyasəti identifikasiya edən User-Agent tələb edir */
  photonUrl: string;
  nominatimUrl: string;
  geocoderUserAgent: string;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const defaultDataset = fileURLToPath(new URL('../../../data/network.json', import.meta.url));
  const datasetPath = env.DATASET_PATH ?? defaultDataset;
  return {
    port: Number(env.PORT ?? 8787),
    host: env.HOST ?? '0.0.0.0',
    datasetPath,
    changesPath: env.CHANGES_PATH ?? datasetPath.replace(/network\.json$/, 'changes.json'),
    schedulesPath: env.SCHEDULES_PATH ?? datasetPath.replace(/network\.json$/, 'schedules.json'),
    corsOrigin: env.CORS_ORIGIN ? env.CORS_ORIGIN.split(',') : true,
    photonUrl: env.PHOTON_URL ?? 'https://photon.komoot.io',
    nominatimUrl: env.NOMINATIM_URL ?? 'https://nominatim.openstreetmap.org',
    geocoderUserAgent:
      env.GEOCODER_USER_AGENT ?? 'SmartRoute/0.1 (+https://github.com/liyevli06-code/lib)',
  };
}
