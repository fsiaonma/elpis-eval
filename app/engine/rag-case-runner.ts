import type { EvaluationCase, MetricResult } from '../domain/types';
import { ElpisRagAdapter } from '../adapters/elpis-rag.adapter';
import type { RagTarget } from '../adapters/elpis-rag.adapter';
import {
  aggregateRagQuality,
  answerKeywordHit,
  contextPrecision,
  contextRecall,
  type RagMetricScores,
} from './rag-metrics';
import { resolveJudgeConfig, runLlmJudge, type LlmJudgeConfig } from './llm-judge';
import type { CaseResult } from '../domain/types';

export async function runLiveRagCase(
  testCase: EvaluationCase,
  target: RagTarget,
  judgeConfig: LlmJudgeConfig,
): Promise<CaseResult> {
  const question = String(testCase.input.question ?? testCase.input.query ?? '');
  if (!question) {
    return skipCase(testCase.id, '用例缺少问题内容');
  }

  const adapter = new ElpisRagAdapter(target, { allowPrivate: true });
  const refs = (testCase.referenceData?.referenceContexts as string[]) ?? [];
  const expectedPatterns = (testCase.referenceData?.expectedPatterns as string[]) ?? [];
  const expectedAnswer = testCase.expectedOutput as string | undefined;

  let chat;
  try {
    chat = await adapter.chat(question, { topK: target.topK });
  } catch (error) {
    return failCase(testCase.id, 'rag_api', error instanceof Error ? error.message : String(error));
  }

  const retrievedTexts = chat.sources?.map((s) => s.content) ?? [];
  const metricInput = {
    question,
    answer: chat.answer,
    retrievedTexts,
    referenceContexts: refs,
    expectedAnswer,
    expectedPatterns,
  };

  const scores: RagMetricScores = {
    contextRecall: contextRecall(metricInput),
    contextPrecision: contextPrecision(metricInput),
    answerKeywordHit: answerKeywordHit(metricInput),
    faithfulness: null,
    answerCorrectness: null,
  };

  const contextBlob = retrievedTexts.join('\n---\n');

  try {
    const faith = await runLlmJudge(judgeConfig, {
      dimension: 'faithfulness',
      question,
      answer: chat.answer,
      context: contextBlob,
    });
    if (faith.status === 'ok') {
      scores.faithfulness = faith.score;
    }
  } catch {
    scores.faithfulness = null;
  }

  if (expectedAnswer || expectedPatterns.length) {
    try {
      const corr = await runLlmJudge(judgeConfig, {
        dimension: 'answer_correctness',
        question,
        answer: chat.answer,
        context: contextBlob,
        expectedAnswer: expectedAnswer ?? expectedPatterns.join('; '),
      });
      if (corr.status === 'ok') {
        scores.answerCorrectness = corr.score;
      }
    } catch {
      scores.answerCorrectness = null;
    }
  }

  const quality = aggregateRagQuality(scores);
  const passThreshold = Number(testCase.metadata.passThreshold ?? 0.65);
  const passed = quality >= passThreshold;

  const metrics: MetricResult[] = [
    metric('context_recall', scores.contextRecall, testCase.provenance.confidence),
    metric('context_precision', scores.contextPrecision, testCase.provenance.confidence),
    metric('answer_keyword_hit', scores.answerKeywordHit, testCase.provenance.confidence),
  ];
  if (scores.faithfulness !== null) {
    metrics.push(metric('faithfulness', scores.faithfulness, judgeConfig.mockMode ? 0.35 : 0.85));
  }
  if (scores.answerCorrectness !== null) {
    metrics.push(metric('answer_correctness', scores.answerCorrectness, judgeConfig.mockMode ? 0.35 : 0.85));
  }
  metrics.push(metric('rag_quality_aggregate', quality, testCase.provenance.confidence));

  return {
    caseId: testCase.id,
    passed,
    skipped: false,
    notApplicable: false,
    metrics,
    executionKind: 'live_rag',
    failureType: passed ? undefined : 'rag_quality',
    failureReason: passed
      ? undefined
      : `RAG 综合分 ${(quality * 100).toFixed(0)}%，低于及格线 ${(passThreshold * 100).toFixed(0)}%`,
    failureEvidence: {
      question,
      scores,
      answerExcerpt: chat.answer.slice(0, 500),
      sourceCount: chat.sources?.length ?? 0,
      traceId: chat.traceId,
      timings: chat.timings,
    },
    verifiedFinding: true,
    liveEvidence: {
      question,
      answer: chat.answer.slice(0, 4000),
      sourceCount: chat.sources?.length ?? 0,
      traceId: chat.traceId,
      retrievalMs: chat.timings?.retrievalMs,
      totalMs: chat.timings?.totalMs,
    },
  };
}

function metric(dimension: string, score: number, confidence: number): MetricResult {
  return {
    dimension,
    score,
    sampleCount: 1,
    confidence,
    status: 'ok',
  };
}

function skipCase(caseId: string, reason: string): CaseResult {
  return {
    caseId,
    passed: false,
    skipped: true,
    notApplicable: false,
    metrics: [],
    failureReason: reason,
    verifiedFinding: true,
    executionKind: 'live_rag',
  };
}

function failCase(caseId: string, type: string, reason: string): CaseResult {
  return {
    caseId,
    passed: false,
    skipped: false,
    notApplicable: false,
    metrics: [],
    failureType: type,
    failureReason: reason,
    verifiedFinding: true,
    executionKind: 'live_rag',
  };
}