import { buildApp } from './app';
import { loadConfig } from './config';
import { loadDataset } from './dataset';
import { NominatimProvider } from './places/nominatim';
import { PhotonProvider } from './places/photon';
import { PlacesService } from './places/service';
import { NoRealtimeProvider } from './realtime';

const config = loadConfig();
const dataset = await loadDataset(config.datasetPath, config.changesPath, config.schedulesPath);

if (!dataset) {
  console.warn(
    `[smartroute] Dataset tapılmadı: ${config.datasetPath}\n` +
      '  Marşrut endpoint-ləri 503 qaytaracaq. Real məlumatı çəkmək üçün: npm run data:build',
  );
} else {
  const m = dataset.network.meta;
  console.log(`[smartroute] Dataset: ${m.counts.routes} marşrut, ${m.counts.stops} dayanacaq (${m.generatedAt})`);
}

const photon = new PhotonProvider(config.photonUrl, config.geocoderUserAgent);

const app = await buildApp({
  config,
  dataset,
  places: new PlacesService(photon, new NominatimProvider(config.nominatimUrl, config.geocoderUserAgent), photon),
  realtime: new NoRealtimeProvider(),
});

await app.listen({ port: config.port, host: config.host });
console.log(`[smartroute] API http://localhost:${config.port}`);
