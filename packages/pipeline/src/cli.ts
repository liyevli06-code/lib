import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import type { Network } from '@smartroute/core';
import { buildNetwork, validateFares, type FareTable } from './build-network';
import { diffNetworks } from './diff';
import { assertPlausible } from './sanity';
import { fetchOverpass, type OverpassResponse } from './overpass';

/**
 * İstifadə:
 *   npm run data:build                      # Overpass-dan çəkir
 *   npm run data:build -- --input raw.json  # saxlanmış Overpass cavabından
 */
function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

async function readJson<T>(path: string): Promise<T | null> {
  try {
    return JSON.parse(await readFile(path, 'utf8')) as T;
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw e;
  }
}

async function main() {
  const root = resolve(process.cwd(), process.env.INIT_CWD ?? '.');
  const outPath = resolve(root, arg('out') ?? 'data/network.json');
  const changesPath = resolve(dirname(outPath), 'changes.json');
  const faresPath = resolve(root, arg('fares') ?? 'data/fares.json');
  const input = arg('input');

  const osm: OverpassResponse = input
    ? JSON.parse(await readFile(resolve(root, input), 'utf8'))
    : await fetchOverpass();

  const rawFares = await readJson<unknown>(faresPath);
  const fares: FareTable = rawFares ? validateFares(rawFares) : {};

  const { network, report } = buildNetwork(osm, fares);
  if (network.routes.length === 0) {
    throw new Error('Heç bir marşrut tapılmadı — mövcud faylın üzərinə yazılmadı.');
  }

  const previous = await readJson<Network>(outPath);
  if (!process.argv.includes('--force')) assertPlausible(previous, network);
  const changes = diffNetworks(previous, network);

  await mkdir(dirname(outPath), { recursive: true });
  await writeFile(outPath, JSON.stringify(network));
  await writeFile(changesPath, JSON.stringify(changes, null, 2));

  const c = network.meta.coverage;
  console.log(
    `Hazırdır: ${network.meta.counts.routes} marşrut, ${network.meta.counts.stops} dayanacaq.\n` +
      `Haqqı məlum: ${c.routesWithFare}, cədvəl/interval məlum: ${c.routesWithSchedule}, ` +
      `yol xətti: ${c.routesWithShape}, əlçatanlıq məlum dayanacaq: ${c.stopsWithWheelchair}.\n` +
      `Atılan marşrutlar: ${report.skippedRoutes.length}. Dəyişikliklər: +${changes.added.length} −${changes.removed.length} ~${changes.changed.length}`,
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
