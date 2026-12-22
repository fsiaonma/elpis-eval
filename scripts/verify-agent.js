// Run after build:modules. Never import operator configuration or touch real histories.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const { agentSamples } = require('../dist/domain/agent-samples');
const legacy = require('./fixtures/legacy.report.json');
const offlineBatch = require('./fixtures/offline-elpis');
const port = Number(process.env.VERIFY_PORT || 18643);
const host = `http://127.0.0.1:${port}`;
const prefix = '/api/proj/agent-eval';

// Use Elpis' own transport for protocol parity. Only stub browser presentation.
function loadClient() {
  const ts = require('typescript');
  const source = require('node:fs').readFileSync('node_modules/@fsiaonma/elpis/app/pages/common/curl.js', 'utf8');
  const result = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
  });
  const client = {};
  const modules = {
    'element-plus': { ElMessage: { error() {} } }, './i18n.js': { t: key => key },
    axios: require('axios').create({ baseURL: host, proxy: false }), md5: require('md5'),
  };
  require('node:vm').runInNewContext(result.outputText, {
    exports: client, require: name => modules[name], window: { projKey: 'workspace' },
  });
  return client.default;
}
const curl = loadClient();

async function request(route, body) {
  return curl({ url: route, method: body === undefined ? 'get' : 'post', data: body,
    headers: { 'content-type': 'application/json' } });
}

async function api(route, body) {
  const result = await request(prefix + route, body);
  assert.equal(result.success, true, result.message);
  return result.data;
}

async function serve(dataDir, action, withTarget = false) {
  const child = spawn(process.execPath, ['-e', `
    const p = require.resolve('./config/config.prod.js');
    const config = require('./config/config.default.js');
    if (${withTarget}) config.eval.defaultRagTarget = {
      baseUrl: 'http://127.0.0.1:18642', knowledgeBaseId: 'synthetic', apiKey: 'TEST_ONLY', topK: 5
    };
    require.cache[p] = { loaded: true, exports: config };
    require('node:net').Socket.prototype.connect = function () {
      console.error('UNEXPECTED_OUTBOUND');
      throw new Error('offline');
    };
    require('./server.js');
  `], {
    env: { PATH: process.env.PATH, PORT: String(port), EVAL_DATA_DIR: dataDir },
  });
  let logs = '';
  child.stderr.on('data', chunk => { logs += chunk; });
  try {
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Server startup timed out')), 15000);
      child.once('exit', () => { clearTimeout(timer); reject(new Error(logs.slice(-600))); });
      child.stdout.on('data', chunk => {
        logs += chunk;
        if (logs.includes('Elpis Eval is ready')) { clearTimeout(timer); resolve(); }
      });
    });
    await action();
  } finally {
    if (child.exitCode === null && child.signalCode === null) {
      child.kill();
      await once(child, 'exit');
    }
    assert.doesNotMatch(logs, /UNEXPECTED_OUTBOUND|PRIVATE_INPUT_MARKER|PRIVATE_OUTPUT_MARKER/);
  }
}

async function main() {
  await fs.mkdir('.elpis', { recursive: true });
  const dir = await fs.mkdtemp(path.resolve('.elpis/verify-'));
  const reports = [];
  try {
    await serve(dir, async () => {
      assert.deepEqual(await api('/projects'), []);
      const sample = agentSamples[0];
      const projectName = 'Synthetic';
      for (const batch of [
        { ...sample, cases: [...sample.cases, sample.cases[0]] },
        { ...sample, cases: [{ ...sample.cases[0], assert: {} }] },
        { ...sample, observations: [...sample.observations, sample.observations[0]] },
        { ...sample, variant: { label: 'x'.repeat(66000) } },
        { ...sample, observations: [{ caseId: 'order-01', args: 'PRIVATE_INPUT_MARKER' }] },
      ]) assert.equal((await request(prefix + '/runs', { projectName, batch })).success, false);
      assert.notEqual((await request(prefix + '/runs', '{')).success, true);
      assert.deepEqual(await api('/projects'), []);
      const a = await api('/runs', { projectName, batch: sample });
      const projectId = a.projectId;
      reports.push(a, ...await Promise.all(agentSamples.slice(1).map(batch => api('/runs', { projectId, batch }))));
      assert.deepEqual(reports.map(r => [r.summary.passed, r.summary.valid]), [[3, 4], [2, 3], [1, 2], [2, 2]]);
      assert.equal(new Set(reports.map(r => r.runId)).size, 4);
      const batch = structuredClone(sample);
      batch.cases[0].input = 'PRIVATE_INPUT_MARKER';
      batch.observations[0].output = 'PRIVATE_OUTPUT_MARKER';
      const redacted = await api('/runs', { projectId, batch });
      assert.doesNotMatch(JSON.stringify(redacted), /PRIVATE_|observations|knowledgeBaseId/);
      const files = await fs.readdir(path.join(dir, 'agent-eval/v1'));
      assert.equal(files.length, 5);
      assert.ok(files.every(file => file.endsWith('.json')));
    });

    const evalDir = path.join(dir, 'evaluations');
    await fs.mkdir(evalDir, { recursive: true });
    const old = path.join(evalDir, `${legacy.runId}.report.json`);
    const original = await fs.readFile(path.join(__dirname, 'fixtures/legacy.report.json'), 'utf8');
    await fs.writeFile(old, original);
    const { runId, cases, dimensions, notes, ...row } = legacy;
    await fs.writeFile(path.join(evalDir, `${runId}.json`), JSON.stringify({ ...row, id: runId, status: 'completed', done: 3 }));
    await serve(dir, async () => {
      assert.equal((await api('/projects')).length, 1);
      const history = await api(`/runs?projectId=${reports[0].projectId}`);
      assert.equal(history.length, 5);
      assert.ok(history.every(r => !('cases' in r)));
      for (const report of reports) assert.deepEqual(await api(`/runs/${report.runId}`), report);
      const compare = (a, b) => `/compare?base=${reports[a].runId}&candidate=${reports[b].runId}`;
      const orders = await api(compare(0, 1));
      assert.deepEqual(orders.common, { valid: 3, basePassed: 2, candidatePassed: 2, baseRate: 2 / 3, candidateRate: 2 / 3, deltaPp: 0 });
      assert.deepEqual(orders.counts, { regression: 1, fixed: 1, still_passed: 1, still_failed: 0, incomparable: 1 });
      assert.equal((await api(compare(2, 3))).common.deltaPp, 50);
      assert.match((await request(prefix + compare(0, 2))).message, /^SUITE/);
      const result = await request(`/api/proj/kb/runs/${runId}/report`);
      assert.deepEqual(result.data.report, legacy);
      const first = await api('/runs', { projectName: 'Elpis offline', batch: await offlineBatch(false) });
      const next = await api('/runs', { projectId: first.projectId, batch: await offlineBatch(true) });
      assert.deepEqual(next.cases[0].rules.map(r => r.status), ['passed', 'failed', 'passed']);
      assert.equal(next.cases[0].rules[1].evidence[0].path, 'steps[1]');
      assert.equal((await api(`/compare?base=${first.runId}&candidate=${next.runId}`)).counts.regression, 1);
      assert.match((await request(`${prefix}/compare?base=${first.runId}&candidate=${reports[0].runId}`)).message, /^PROJECT/);
      assert.equal(await fs.readFile(old, 'utf8'), original);
    }, true);
    console.log('Offline HTTP: samples, invalid imports, concurrency, redaction, restart, comparisons, legacy report and Elpis graph OK');
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
