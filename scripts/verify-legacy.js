// Exercise the original Job bootstrap and manifest runner with project fixtures only.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');

async function main() {
  await fs.mkdir('.elpis', { recursive: true });
  const dataDir = await fs.mkdtemp(path.resolve('.elpis/legacy-'));
  const fixtures = path.resolve('benchmarks');
  Object.assign(process.env, {
    _ENV: 'production', EVAL_DATA_DIR: dataDir, EVAL_MOCK: '1',
    EVAL_ALLOWED_LOCAL_ROOTS: fixtures, EVAL_BENCHMARK_DIR: fixtures,
  });
  require.cache[require.resolve('../config/config.prod.js')] = { loaded: true, exports: {} };
  const { jobStart } = require('@fsiaonma/elpis');
  const { EvalStore } = require('../dist/store/eval.store');
  const { loadBenchmarks } = require('../dist/benchmark/loader');
  const { runBenchmark } = require('../dist/benchmark/runner');
  const store = new EvalStore({ get: () => ({ dataDir }) });
  try {
    await store.onModuleInit();
    const project = await store.createProject({
      name: 'Synthetic legacy project',
      input: { kind: 'local', value: path.join(fixtures, 'context-js-mini') },
      runtime: { status: 'static_analysis_only', sandboxAvailable: false },
    });
    for (const [name, expected] of [['project-analyze', 'ready'], ['evaluation-run', 'completed']]) {
      await jobStart(name, { input: { projectId: project.id }, timeoutMs: 15000 });
      const result = await store.getProject(project.id);
      assert.equal(result.status, expected, result.error);
    }
    const [run] = await store.listRuns(project.id);
    assert.equal(run.status, 'completed');
    assert.ok(await store.getReport(run.runId));
    const manifests = await loadBenchmarks(fixtures);
    assert.ok(manifests.length >= 5);
    for (const manifest of manifests) {
      const { result } = await runBenchmark(manifest);
      assert.equal(result.status, 'completed');
      console.log(manifest.benchmarkId, result.status, result.caseResults.length, 'cases');
    }
    assert.ok(!(await fs.readdir(dataDir)).includes('agent-eval'));
  } finally {
    await fs.rm(dataDir, { recursive: true, force: true });
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
