import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as path from 'path';
import { loadBenchmarks } from './loader';
import { runBenchmark } from './runner';

test('repo benchmark runs with real fixture analysis', async () => {
  const dir = path.join(process.cwd(), 'benchmarks');
  const all = await loadBenchmarks(dir);
  const manifest = all.find((b) => b.benchmarkId === 'repo-vue-mini-v1');
  assert.ok(manifest);

  const { result } = await runBenchmark(manifest!, undefined, {
    repoRoot: path.join(dir, 'repo-vue-mini'),
  });
  assert.equal(result.status, 'completed');
  assert.ok(result.caseResults.every((r) => r.passed));
});