import { promises as fs } from 'fs';
import * as path from 'path';
import type { BenchmarkManifest } from '../domain/types';

export async function loadBenchmarks(benchmarkDir: string): Promise<BenchmarkManifest[]> {
  const manifests: BenchmarkManifest[] = [];
  const entries = await fs.readdir(benchmarkDir, { withFileTypes: true }).catch(() => []);
  for (const ent of entries) {
    if (!ent.isDirectory()) continue;
    const manifestPath = path.join(benchmarkDir, ent.name, 'manifest.json');
    const text = await fs.readFile(manifestPath, 'utf8').catch(() => null);
    if (!text) continue;
    try {
      manifests.push(JSON.parse(text) as BenchmarkManifest);
    } catch {
      // skip invalid
    }
  }
  return manifests.sort((a, b) => a.benchmarkId.localeCompare(b.benchmarkId));
}