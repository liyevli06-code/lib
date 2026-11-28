import { readFile } from 'node:fs/promises';
import { TransitIndex, type Network } from '@smartroute/core';

export interface NetworkChanges {
  generatedAt: string;
  previousGeneratedAt: string | null;
  added: { id: string; ref: string }[];
  removed: { id: string; ref: string }[];
  changed: { id: string; ref: string; reason: string }[];
}

export interface Dataset {
  network: Network;
  index: TransitIndex;
  changes: NetworkChanges | null;
  routeById: Map<string, Network['routes'][number]>;
}

async function readJson<T>(path: string): Promise<T | null> {
  try {
    return JSON.parse(await readFile(path, 'utf8')) as T;
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw e;
  }
}

/** Dataset yoxdursa null qaytarır — API bu halda 503 ilə açıq izah verir. */
export async function loadDataset(networkPath: string, changesPath: string): Promise<Dataset | null> {
  const network = await readJson<Network>(networkPath);
  if (!network) return null;
  const changes = await readJson<NetworkChanges>(changesPath);
  return {
    network,
    index: new TransitIndex(network),
    changes,
    routeById: new Map(network.routes.map((r) => [r.id, r])),
  };
}
