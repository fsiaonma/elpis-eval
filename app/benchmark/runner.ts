import * as path from 'path';
import type { BenchmarkManifest, EvaluationProjectMeta, ProjectProfile } from '../domain/types';
import { analyzeWorkspace } from '../analyzer/project-analyzer';
import { buildRagQualityCases } from '../dataset/rag-quality-cases';
import { runEvaluation } from '../engine/evaluation-engine';
import { WorkspaceReader } from '../repo/workspace-reader';

export async function runBenchmark(
  manifest: BenchmarkManifest,
  profileOverride?: Partial<ProjectProfile>,
  options?: { repoRoot?: string },
): Promise<Awaited<ReturnType<typeof runEvaluation>>> {
  let analyzed: ProjectProfile | null = null;
  if (options?.repoRoot) {
    const reader = new WorkspaceReader(options.repoRoot, {
      maxFiles: 5_000,
      maxFileBytes: 512 * 1024,
      maxTotalBytes: 20 * 1024 * 1024,
    });
    await reader.scan();
    analyzed = await analyzeWorkspace(reader, manifest.benchmarkId);
  }

  const profile: ProjectProfile = analyzed ?? {
    projectName: manifest.benchmarkId,
    description: manifest.description,
    languages: ['TypeScript'],
    frameworks: profileOverride?.frameworks ?? ['Elpis Framework'],
    architecture: profileOverride?.architecture ?? [],
    coreModules: profileOverride?.coreModules ?? ['app/modules/'],
    aiCapabilities: profileOverride?.aiCapabilities ?? ['mixed_ai_application'],
    models: [],
    agents: profileOverride?.agents ?? ['eval-smoke'],
    tools: [],
    skills: [],
    dataSources: [],
    apiEndpoints: profileOverride?.apiEndpoints ?? [],
    runtimeEntry: profileOverride?.runtimeEntry ?? ['server.js'],
    dependencies: profileOverride?.dependencies ?? ['@fsiaonma/elpis'],
    externalServices: [],
    evaluationOpportunities: [manifest.evaluationType],
    evidence: [],
    ...profileOverride,
  };

  if (analyzed && profileOverride) {
    Object.assign(profile, profileOverride);
  }

  const meta: EvaluationProjectMeta = {
    id: `benchmark-${manifest.benchmarkId}`,
    name: manifest.benchmarkId,
    input: { kind: 'local', value: manifest.source },
    status: 'ready',
    runtime: {
      status: 'static_analysis_only',
      discovery: ['benchmark fixture'],
      missingConfiguration: [],
      entryPoints: [],
      sandboxAvailable: false,
    },
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  let cases = manifest.cases.map((c) => ({ ...c, projectId: meta.id }));
  if (manifest.adapter === 'rag' && cases.length === 0) {
    cases = buildRagQualityCases(meta.id);
  }

  return runEvaluation({
    projectId: meta.id,
    profile,
    cases,
    ragTarget: null,
    evalMockMode: true,
  });
}