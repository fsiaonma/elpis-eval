/**
 * Builds the static GitHub Pages site into ./dist-demo:
 * - Official website from ./docs/ at the root (/)
 * - Standalone read-only Vue demo app at ./dist-demo/demo/ (/demo/)
 */
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('node:child_process');
const { build } = require('vite');
const vuePlugin = require('@vitejs/plugin-vue');

const vue = vuePlugin.default || vuePlugin;
const ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'dist-demo');
const DOCS_DIR = path.join(ROOT, 'docs');
const DEMO_OUT_DIR = path.join(OUT_DIR, 'demo');

// CI builds the demo directly after npm ci. Generate from reviewed inputs only,
// using the production scorer, without opening a store or exporting local runs.
function agentFixtures() {
  const out = path.join(ROOT, '.elpis/demo-modules');
  execFileSync(process.execPath, [require.resolve('typescript/bin/tsc'), '-p', ROOT, '--outDir', out], { stdio: 'inherit' });
  const { agentSamples } = require(path.join(out, 'domain/agent-samples'));
  const { validateBatch } = require(path.join(out, 'domain/agent-import'));
  const { compareAgent } = require(path.join(out, 'engine/agent-compare'));
  const { buildAgentReport } = require(path.join(out, 'modules/eval-platform/agent-eval.service'));
  const projects = [];
  const reports = [];
  const comparisons = {};
  for (const sample of agentSamples) {
    const batch = validateBatch(sample);
    if (!batch.synthetic) throw new Error('Demo requires synthetic fixtures');
    let project = projects.find(p => p.projectName === batch.suite);
    if (!project) {
      project = { projectName: batch.suite, projectId: `demo-${batch.suite}` };
      projects.push(project);
    }
    const id = `${project.projectId}-${batch.variant.label}`;
    reports.unshift(buildAgentReport(batch, project, id, new Date(Date.UTC(2026, 11, 22, 0, reports.length)).toISOString()));
  }
  for (const a of reports) for (const b of reports) {
    if (a.projectId === b.projectId && a !== b) comparisons[`${a.runId}/${b.runId}`] = compareAgent(a, b);
  }
  return { projects, reports, comparisons };
}

async function main() {
  const fixtures = agentFixtures();
  fs.rmSync(OUT_DIR, { recursive: true, force: true });
  fs.mkdirSync(OUT_DIR, { recursive: true });

  // Copy website files from docs/ (index.html, site/, assets/, .nojekyll, etc.).
  fs.cpSync(DOCS_DIR, OUT_DIR, {
    recursive: true,
    filter: (src) => path.basename(src) !== '.DS_Store',
  });
  fs.writeFileSync(path.join(OUT_DIR, '.nojekyll'), '');

  // Build the interactive read-only demo app under dist-demo/demo/.
  await build({
    configFile: false,
    root: path.join(ROOT, 'demo'),
    base: './',
    plugins: [vue(), {
      name: 'synthetic-agent-reports',
      resolveId(id) { if (id === 'virtual:agent-reports') return '\0agent-reports'; },
      load(id) { if (id === '\0agent-reports') return `export default ${JSON.stringify(fixtures)}`; },
    }],
    css: {
      preprocessorOptions: {
        less: {},
      },
    },
    resolve: {
      extensions: ['.js', '.ts', '.vue', '.less', '.css', '.json'],
      alias: {
        '$elpisCommon/curl.js': path.join(ROOT, 'demo/mock-curl.js'),
      },
    },
    build: {
      outDir: DEMO_OUT_DIR,
      emptyOutDir: true,
      sourcemap: false,
    },
  });
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
