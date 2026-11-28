import { buildApp } from './app';
import { loadConfig } from './config';
import { loadDataset } from './dataset';
import { Geocoder } from './geocode';
import { NoRealtimeProvider } from './realtime';

const config = loadConfig();
const dataset = await loadDataset(config.datasetPath, config.changesPath);

if (!dataset) {
  console.warn(
    `[smartroute] Dataset tapılmadı: ${config.datasetPath}\n` +
      '  Marşrut endpoint-ləri 503 qaytaracaq. Real məlumatı çəkmək üçün: npm run data:build',
  );
} else {
  const m = dataset.network.meta;
  console.log(`[smartroute] Dataset: ${m.counts.routes} marşrut, ${m.counts.stops} dayanacaq (${m.generatedAt})`);
}

const app = await buildApp({
  config,
  dataset,
  geocoder: new Geocoder(config.geocoderUrl, config.geocoderUserAgent),
  realtime: new NoRealtimeProvider(),
});

await app.listen({ port: config.port, host: config.host });
console.log(`[smartroute] API http://localhost:${config.port}`);
