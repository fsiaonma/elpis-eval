import { randomUUID } from 'crypto';
import type {
  CaseResult,
  EvaluationCase,
  EvaluationReport,
  EvaluationResult,
  EvaluationRunStatus,
  MetricResult,
  ProjectProfile,
  RagTargetConfig,
  ReportSectionSummary,
  RunTarget,
} from '../domain/types';
import type { RagTarget } from '../adapters/elpis-rag.adapter';
import { aggregateMetrics, evaluateAssertions, type EvalContext } from './deterministic';
import { resolveJudgeConfig } from './llm-judge';
import { runLiveRagCase } from './rag-case-runner';

export interface RunEvaluationOptions {
  projectId: string;
  profile: ProjectProfile;
  cases: EvaluationCase[];
  caseIds?: string[];
  /** Set when the run record was created before the run started. */
  runId?: string;
  startedAt?: string;
  /** Copied onto the run and the report so they say which knowledge base was evaluated. */
  target?: RunTarget;
  ragTarget?: RagTargetConfig | null;
  aiConfig?: unknown;
  evalMockMode?: boolean;
}

export function isLiveRagCase(c: EvaluationCase): boolean {
  return (
    c.evaluationType === 'dataset' &&
    (c.metadata.execution === 'live_rag' || c.tags.includes('live-rag'))
  );
}

function isStructuralCase(c: EvaluationCase): boolean {
  return c.metadata.execution === 'structural' || c.evaluationType === 'artifact';
}

function needsRuntimeTrace(c: EvaluationCase): boolean {
  return (c.assertions ?? []).some((item) => item.type === 'trace_steps' || item.type === 'elpis_assert');
}

function hasRuntimeTrace(ctx: EvalContext): boolean {
  return ctx.output !== undefined || ctx.steps !== undefined;
}

function unevaluatedTask(c: EvaluationCase): CaseResult {
  return {
    caseId: c.id,
    passed: false,
    skipped: false,
    notApplicable: true,
    metrics: [
      {
        dimension: c.evaluationType,
        score: null,
        sampleCount: 0,
        confidence: c.provenance.confidence,
        status: 'not_applicable',
      },
    ],
    failureReason: '未评：缺少运行证据',
    verifiedFinding: false,
    executionKind: 'structural',
  };
}

function sectionFromResults(
  label: string,
  results: CaseResult[],
  scoringRule: string,
): ReportSectionSummary {
  const active = results.filter((r) => !r.skipped && !r.notApplicable);
  const passed = active.filter((r) => r.passed).length;
  const failed = active.filter((r) => !r.passed).length;
  const skipped = results.filter((r) => r.skipped).length;
  const metrics = aggregateMetrics(active);
  const scored = metrics.filter((m) => m.dimension.endsWith('aggregate') || m.sampleCount > 0);
  const dimScores = active.length
    ? active.filter((r) => r.passed).length / active.length
    : null;
  const score =
    metrics.find((m) => m.dimension === 'rag_quality_aggregate')?.score ??
    dimScores;

  let status: ReportSectionSummary['status'] = 'ok';
  if (results.length === 0 || results.every((r) => r.skipped)) {
    status = 'skipped';
  } else if (failed > 0) {
    status = 'partial';
  }

  return {
    label,
    status,
    testCases: results.length,
    passed,
    failed,
    skipped,
    score: score ?? null,
    scoringRule,
    dimensions: metrics,
  };
}

export async function runEvaluation(options: RunEvaluationOptions): Promise<{
  result: EvaluationResult;
  report: EvaluationReport;
}> {
  const runId = options.runId ?? randomUUID();
  const startedAt = options.startedAt ?? new Date().toISOString();
  const selected = options.caseIds
    ? options.cases.filter((c) => options.caseIds!.includes(c.id))
    : options.cases;

  const judgeConfig = resolveJudgeConfig(options.aiConfig, Boolean(options.evalMockMode));
  const ragTarget = options.ragTarget
    ? ({
        baseUrl: options.ragTarget.baseUrl,
        knowledgeBaseId: options.ragTarget.knowledgeBaseId,
        apiKey: options.ragTarget.apiKey,
        topK: options.ragTarget.topK,
        scoreThreshold: options.ragTarget.scoreThreshold,
      } satisfies RagTarget)
    : null;

  const structuralResults: CaseResult[] = [];
  const ragResults: CaseResult[] = [];
  const otherResults: CaseResult[] = [];

  const ctx: EvalContext = { profile: options.profile };

  for (const c of selected) {
    if (isLiveRagCase(c)) {
      if (!ragTarget?.apiKey || !ragTarget.knowledgeBaseId) {
        ragResults.push({
          caseId: c.id,
          passed: false,
          skipped: true,
          notApplicable: false,
          metrics: [],
          failureReason:
            '已跳过：项目尚未配置 RAG 目标（服务地址、知识库 ID、API Key）。',
          executionKind: 'live_rag',
          verifiedFinding: true,
        });
        continue;
      }
      ragResults.push(await runLiveRagCase(c, ragTarget, judgeConfig));
      continue;
    }

    if (needsRuntimeTrace(c) && !hasRuntimeTrace(ctx)) {
      const result = unevaluatedTask(c);
      if (isStructuralCase(c) || c.evaluationType === 'artifact') structuralResults.push(result);
      else otherResults.push(result);
      continue;
    }

    if (isStructuralCase(c) || c.evaluationType === 'artifact') {
      structuralResults.push({
        ...evaluateAssertions(c, ctx),
        executionKind: 'structural',
      });
      continue;
    }

    otherResults.push({
      ...evaluateAssertions(c, ctx),
      executionKind: 'structural',
    });
  }

  const caseResults = [...structuralResults, ...ragResults, ...otherResults];
  const structuralSection = sectionFromResults(
    'Structural / smoke',
    [...structuralResults, ...otherResults],
    'Binary assertion pass rate on static project profile',
  );
  const ragSection = sectionFromResults(
    'RAG quality (live API)',
    ragResults,
    'Mean of context metrics + keyword hit + LLM judge (faithfulness / correctness)',
  );

  const passed = caseResults.filter((r) => r.passed).length;
  const failed = caseResults.filter((r) => !r.passed && !r.skipped && !r.notApplicable).length;
  const skipped = caseResults.filter((r) => r.skipped).length;
  const notApplicable = caseResults.filter((r) => r.notApplicable).length;

  const metrics = aggregateMetrics(caseResults.filter((r) => !r.skipped));
  const reportTier =
    ragSection.status === 'skipped'
      ? 'structural_only'
      : structuralSection.testCases > 0
        ? 'mixed'
        : 'live_quality';

  const structuralScore = structuralSection.score;
  const ragQualityScore = ragSection.status === 'skipped' ? null : ragSection.score;
  const overallScore =
    reportTier === 'mixed' && structuralScore !== null && ragQualityScore !== null
      ? (structuralScore + ragQualityScore) / 2
      : ragQualityScore ?? structuralScore;

  const confidenceNotes: string[] = [];
  if (judgeConfig.mockMode) {
    confidenceNotes.push(
      '模型裁判处于模拟模式（开启了 EVAL_MOCK 或没有配置模型 API Key），忠实度和答案正确性的分数不可信。',
    );
  }
  if (ragSection.status === 'skipped') {
    confidenceNotes.push(
      'RAG 质量部分没有运行：请配置 RAG 目标，并在题库里准备至少一道启用的题目。',
    );
  }
  const unreviewed = selected.filter((c) => isLiveRagCase(c) && c.metadata.reviewed === false).length;
  if (ragResults.length > 0 && unreviewed > 0) {
    confidenceNotes.push(
      `RAG 题目共 ${ragResults.length} 道，其中 ${unreviewed} 道由模型生成、未经人工确认。`,
    );
  }
  if (ragResults.length > 0 && ragResults.length < 5) {
    confidenceNotes.push('RAG 质量题目数量偏少，结论仅供参考，建议扩充题库。');
  }

  const endedAt = new Date().toISOString();
  const status: EvaluationRunStatus = 'completed';

  const result: EvaluationResult = {
    runId,
    projectId: options.projectId,
    status,
    caseResults,
    metrics,
    overallScore,
    scoringRule:
      'structural: assertion pass rate; rag: mean(context_recall, context_precision, keywords, judges)',
    startedAt,
    endedAt,
    target: options.target,
  };

  const report: EvaluationReport = {
    projectId: options.projectId,
    runId,
    target: options.target,
    reportTier,
    overview: {
      projectName: options.profile.projectName,
      projectType: options.profile.aiCapabilities.join(' + '),
      evaluationModes: [...new Set(selected.map((c) => c.evaluationType))],
      status,
      testCases: selected.length,
      passed,
      failed,
      skipped,
      notApplicable,
      overallScore,
      structuralScore,
      ragQualityScore,
    },
    sections: {
      structural: structuralSection,
      ragQuality: ragSection,
    },
    dimensionBreakdown: metrics,
    failures: caseResults
      .filter((r) => !r.passed && !r.skipped && !r.notApplicable)
      .map((r) => ({
        caseId: r.caseId,
        failureType: r.failureType ?? 'assertion',
        evidence: r.failureEvidence ?? null,
        analysis: r.failureReason ?? '未通过',
        verifiedFinding: r.verifiedFinding,
        executionKind: r.executionKind,
      })),
    confidenceNotes,
    generatedAt: endedAt,
  };

  return { result, report };
}