import * as path from 'path';
import type { AICapability, EvaluationMode, ProjectProfile, SourceEvidence } from '../domain/types';
import { WorkspaceReader } from '../repo/workspace-reader';

const ELpis_MARKERS = ['@fsiaonma/elpis', 'serverStart', 'LangGraphOrchestratorService'];
const RAG_MARKERS = ['RagStore', 'knowledge-base', 'retrieval', 'chunkText', 'resolveEmbedder'];
const AGENT_MARKERS = ['.agent.ts', '.agent.js', 'skills:', 'tools:', 'orchestrator.run'];
const RESEARCH_MARKERS = ['radar', 'research', 'trend', 'news', 'snapshot'];

function evidence(
  filePath: string,
  sourceType: SourceEvidence['sourceType'],
  confidence: number,
  excerpt?: string,
  lineStart?: number,
  lineEnd?: number,
): SourceEvidence {
  return { filePath, sourceType, confidence, excerpt, lineStart, lineEnd };
}

function detectLanguages(files: string[]): string[] {
  const langs = new Set<string>();
  for (const f of files) {
    const ext = path.extname(f).toLowerCase();
    if (['.ts', '.tsx'].includes(ext)) langs.add('TypeScript');
    if (['.js', '.jsx', '.mjs', '.cjs'].includes(ext)) langs.add('JavaScript');
    if (ext === '.vue') langs.add('Vue');
    if (ext === '.py') langs.add('Python');
    if (ext === '.go') langs.add('Go');
    if (ext === '.java') langs.add('Java');
    if (ext === '.rs') langs.add('Rust');
  }
  return [...langs];
}

function readDeps(pkg: Record<string, unknown>): string[] {
  const deps = {
    ...(pkg.dependencies as Record<string, string> | undefined),
    ...(pkg.devDependencies as Record<string, string> | undefined),
  };
  return Object.keys(deps ?? {});
}

export async function analyzeWorkspace(reader: WorkspaceReader, displayName: string): Promise<ProjectProfile> {
  const evidences: SourceEvidence[] = [];
  const languages = detectLanguages(reader.files.map((f) => f.relativePath));
  const frameworks: string[] = [];
  const dependencies: string[] = [];
  const agents: string[] = [];
  const skills: string[] = [];
  const tools: string[] = [];
  const models: string[] = [];
  const apiEndpoints: string[] = [];
  const runtimeEntry: string[] = [];
  const architecture: string[] = [];
  const coreModules: string[] = [];
  const externalServices: string[] = [];
  const aiCapabilities = new Set<AICapability>();

  const pkgPaths = reader.findFiles(/(^|\/)package\.json$/);
  for (const pkgPath of pkgPaths.slice(0, 5)) {
    const pkg = await reader.readJson<Record<string, unknown>>(pkgPath);
    if (!pkg) continue;
    dependencies.push(...readDeps(pkg));
    if (dependencies.includes('@fsiaonma/elpis')) {
      frameworks.push('Elpis Framework');
      evidences.push(evidence(pkgPath, 'configuration', 1, '@fsiaonma/elpis'));
    }
    if (dependencies.some((d) => d.includes('nestjs'))) frameworks.push('NestJS');
    if (dependencies.some((d) => d.includes('vue'))) frameworks.push('Vue');
    if (dependencies.some((d) => d.includes('langchain'))) frameworks.push('LangChain');
    if (dependencies.some((d) => d.includes('openai'))) externalServices.push('OpenAI-compatible API');
    const name = typeof pkg.name === 'string' ? pkg.name : displayName;
    if (pkg.scripts && typeof pkg.scripts === 'object') {
      const scripts = pkg.scripts as Record<string, string>;
      if (scripts.start || scripts.serve) {
        runtimeEntry.push(`${pkgPath} → npm start`);
        evidences.push(evidence(pkgPath, 'configuration', 0.9, 'start/serve script'));
      }
    }
    if (name) {
      displayName = name;
    }
  }

  const serverFiles = reader.findFiles(/(^|\/)server\.js$/);
  runtimeEntry.push(...serverFiles.map((f) => f));

  const agentFiles = reader.findFiles(/\.agent\.(ts|js)$/);
  for (const f of agentFiles) {
    const base = path.basename(f).replace(/\.agent\.(ts|js)$/, '');
    agents.push(base);
    evidences.push(evidence(f, 'source_code', 1));
  }
  if (agents.length) {
    aiCapabilities.add(agents.length > 1 ? 'multi_agent_application' : 'agent_application');
  }

  const skillFiles = reader.findFiles(/\.skill\.(ts|js)$/);
  for (const f of skillFiles) {
    skills.push(path.basename(f).replace(/\.skill\.(ts|js)$/, ''));
  }

  const dockerFiles = reader.findFiles(/Dockerfile|docker-compose/);
  if (dockerFiles.length) {
    architecture.push('Containerized deployment');
    evidences.push(evidence(dockerFiles[0]!, 'configuration', 0.8));
  }

  if (reader.findFiles(/^model\//).length) {
    architecture.push('Schema-driven UI (Elpis model)');
    coreModules.push('model/');
  }
  if (reader.findFiles(/^app\/modules\//).length) {
    coreModules.push('app/modules/');
    architecture.push('NestJS feature modules');
  }
  if (reader.findFiles(/^app\/pages\//).length) {
    coreModules.push('app/pages/');
    architecture.push('Vue dashboard pages');
  }

  const sampleFiles = [
    ...reader.findFiles(/config\/config\.default\.js$/),
    ...reader.findFiles(/README/i),
    ...agentFiles.slice(0, 3),
  ];

  let corpus = '';
  for (const f of sampleFiles) {
    const text = await reader.readText(f, 48_000);
    if (text) corpus += `\n--- ${f} ---\n${text}`;
  }

  for (const marker of ELpis_MARKERS) {
    if (corpus.includes(marker)) {
      aiCapabilities.add('developer_tool');
    }
  }
  for (const marker of RAG_MARKERS) {
    if (corpus.includes(marker)) {
      aiCapabilities.add('rag_application');
      evidences.push(evidence('corpus-scan', 'source_code', 0.85, marker));
    }
  }
  if (corpus.match(/llm|chat|completion|prompt/i)) {
    aiCapabilities.add('llm_application');
  }
  for (const marker of RESEARCH_MARKERS) {
    if (corpus.toLowerCase().includes(marker)) {
      aiCapabilities.add('research_tool');
    }
  }

  const controllerFiles = reader.findFiles(/\.controller\.(ts|js)$/);
  for (const f of controllerFiles.slice(0, 20)) {
    const text = await reader.readText(f, 32_000);
    if (!text) continue;
    const matches = text.matchAll(/@(Get|Post|Put|Delete|Patch)\(['"]([^'"]+)['"]\)/g);
    for (const m of matches) {
      apiEndpoints.push(`${m[1]} ${m[2]}`);
    }
  }

  if (aiCapabilities.size > 1) {
    aiCapabilities.add('mixed_ai_application');
  }
  if (aiCapabilities.size === 0) {
    aiCapabilities.add('unknown');
  }

  const evaluationOpportunities: EvaluationMode[] = [];
  const caps = [...aiCapabilities];
  if (caps.some((c) => c === 'rag_application' || c === 'llm_application')) {
    evaluationOpportunities.push('dataset');
  }
  if (caps.includes('developer_tool') || coreModules.length) {
    evaluationOpportunities.push('artifact');
  }
  if (caps.includes('agent_application') || caps.includes('multi_agent_application')) {
    evaluationOpportunities.push('task');
  }
  if (caps.includes('research_tool')) {
    evaluationOpportunities.push('research');
  }
  if (evaluationOpportunities.length === 0) {
    evaluationOpportunities.push('artifact');
  }

  const readme = await reader.readText(
    reader.findFiles(/README(\.md)?$/i)[0] ?? '',
    8_000,
  );

  return {
    projectName: displayName,
    description: readme ? readme.split('\n').slice(0, 5).join(' ').trim().slice(0, 500) : '',
    languages,
    frameworks: [...new Set(frameworks)],
    architecture: [...new Set(architecture)],
    coreModules: [...new Set(coreModules)],
    aiCapabilities: caps,
    models: [...new Set(models)],
    agents: [...new Set(agents)],
    tools: [...new Set(tools)],
    skills: [...new Set(skills)],
    dataSources: reader.findFiles(/^data\//).length ? ['data/'] : [],
    apiEndpoints: [...new Set(apiEndpoints)].slice(0, 40),
    runtimeEntry: [...new Set(runtimeEntry)],
    dependencies: [...new Set(dependencies)].slice(0, 80),
    externalServices: [...new Set(externalServices)],
    evaluationOpportunities: [...new Set(evaluationOpportunities)],
    evidence: evidences,
  };
}