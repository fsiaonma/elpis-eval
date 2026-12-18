/**
 * Exports sanitized sample data from ./data into ./demo/data/demo-data.json
 * so the static GitHub Pages demo can be built without runtime ./data or secrets.
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const DATA_DIR = path.join(ROOT, 'data');
const OUT_FILE = path.join(ROOT, 'demo/data/demo-data.json');
const DEMO_BASE_URL = 'https://demo.elpis-rag.local';

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function listJsonFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((name) => name.endsWith('.json'))
    .sort()
    .map((name) => path.join(dir, name));
}

function sanitizeUrl(url) {
  if (!url) return DEMO_BASE_URL;
  return /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?/i.test(url) ? DEMO_BASE_URL : url;
}

function main() {
  const kbFiles = listJsonFiles(path.join(DATA_DIR, 'knowledge-bases'));
  const evalDir = path.join(DATA_DIR, 'evaluations');
  const bankDir = path.join(DATA_DIR, 'question-banks');

  const kbNames = new Map();
  const rawKbs = kbFiles.map((file) => {
    const kb = readJson(file);
    kbNames.set(kb.id, kb.name);
    return kb;
  });

  const runsByKb = {};
  const runsById = {};
  const reportsByRunId = {};

  for (const file of listJsonFiles(evalDir)) {
    const base = path.basename(file);
    if (base.endsWith('.report.json')) {
      const report = readJson(file);
      if (report.target) {
        report.target.baseUrl = sanitizeUrl(report.target.baseUrl);
        if (!report.target.knowledgeBaseName && kbNames.has(report.kbId)) {
          report.target.knowledgeBaseName = kbNames.get(report.kbId);
        }
      }
      reportsByRunId[report.runId] = report;
      continue;
    }

    const run = readJson(file);
    if (run.status !== 'completed') continue;
    if (run.target) {
      run.target.baseUrl = sanitizeUrl(run.target.baseUrl);
      if (!run.target.knowledgeBaseName && kbNames.has(run.kbId)) {
        run.target.knowledgeBaseName = kbNames.get(run.kbId);
      }
    }
    runsById[run.id] = run;
    if (!runsByKb[run.kbId]) runsByKb[run.kbId] = [];
    runsByKb[run.kbId].push(run);
  }

  for (const list of Object.values(runsByKb)) {
    list.sort((a, b) => String(b.startedAt || '').localeCompare(String(a.startedAt || '')));
  }

  const banksByKb = {};
  for (const kb of rawKbs) {
    const bankFile = path.join(bankDir, kb.id, 'bank.json');
    if (fs.existsSync(bankFile)) {
      const bank = readJson(bankFile);
      if (bank.generation?.status === 'running') {
        delete bank.generation;
      }
      banksByKb[kb.id] = bank;
    } else {
      banksByKb[kb.id] = { knowledgeBaseId: kb.id, documents: [], questions: [] };
    }
  }

  const knowledgeBases = rawKbs.map((kb) => {
    const { apiKey: _removed, ...rest } = kb;
    const runs = runsByKb[kb.id] || [];
    const last = runs[0];
    const bank = banksByKb[kb.id];
    return {
      ...rest,
      baseUrl: sanitizeUrl(kb.baseUrl),
      apiKeyHint: 'rag_****demo',
      questionCount: bank.questions.filter((q) => q.enabled).length,
      runCount: runs.length,
      lastRun: last
        ? { id: last.id, status: last.status, score: last.score, startedAt: last.startedAt }
        : null,
    };
  });

  const payload = {
    generatedAt: new Date().toISOString(),
    judgeReady: true,
    knowledgeBases,
    banksByKb,
    runsByKb,
    runsById,
    reportsByRunId,
  };

  fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });
  fs.writeFileSync(OUT_FILE, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
  console.log(
    `Exported ${knowledgeBases.length} KB(s), ${Object.keys(runsById).length} run(s) -> ${path.relative(ROOT, OUT_FILE)}`,
  );
}

main();
