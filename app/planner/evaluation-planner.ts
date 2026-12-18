import type { AICapability, BenchmarkManifest, EvaluationPlan, ProjectProfile } from '../domain/types';

const BENCHMARK_BY_CAPABILITY: Partial<Record<AICapability, string>> = {
  developer_tool: 'repo-vue-mini-v1',
  rag_application: 'rag-elpis-docs-v1',
  agent_application: 'agent-tool-routing-v1',
  research_tool: 'research-snapshot-v1',
};

export function buildEvaluationPlan(profile: ProjectProfile, benchmarks: BenchmarkManifest[]): EvaluationPlan {
  const modes = [...profile.evaluationOpportunities];
  const dimensions: string[] = [];

  if (modes.includes('dataset')) {
    dimensions.push(
      'answer_correctness',
      'answer_relevance',
      'faithfulness',
      'context_precision',
      'context_recall',
    );
  }
  if (modes.includes('artifact')) {
    dimensions.push(
      'completeness',
      'accuracy',
      'coverage',
      'structural_validity',
      'evidence_validity',
    );
  }
  if (modes.includes('task')) {
    dimensions.push(
      'task_completion',
      'tool_selection_accuracy',
      'execution_success',
      'execution_efficiency',
    );
  }
  if (modes.includes('research')) {
    dimensions.push(
      'information_coverage',
      'source_reliability',
      'fact_accuracy',
      'timeliness',
    );
  }

  const recommendedBenchmarkIds: string[] = [];
  for (const cap of profile.aiCapabilities) {
    const id = BENCHMARK_BY_CAPABILITY[cap];
    if (id && benchmarks.some((b) => b.benchmarkId === id)) {
      recommendedBenchmarkIds.push(id);
    }
  }
  if (recommendedBenchmarkIds.length === 0 && benchmarks.length) {
    recommendedBenchmarkIds.push(benchmarks[0]!.benchmarkId);
  }

  const capSummary = profile.aiCapabilities.join(', ');
  const rationale = `Detected capabilities: ${capSummary}. Planned modes: ${modes.join(', ')}. RAG projects are scored live with the questions in the knowledge base's question bank; configure the elpis-rag API target and prepare the bank before running.`;

  return {
    modes,
    dimensions: [...new Set(dimensions)],
    rationale,
    recommendedBenchmarkIds: [...new Set(recommendedBenchmarkIds)],
  };
}