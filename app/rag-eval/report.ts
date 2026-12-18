import type { CaseResult } from '../domain/types';
import type { BankQuestion } from '../question-bank/types';
import type { EvalCaseReport, EvalDimension, EvalRunReport } from './types';

/** A question passes when its overall score reaches this. */
export const PASS_THRESHOLD = 0.65;
const OVERALL = 'rag_quality_aggregate';

/** One question's outcome in report form. */
export function toCaseReport(question: BankQuestion, result: CaseResult): EvalCaseReport {
  const scores: Record<string, number> = {};
  for (const metric of result.metrics) {
    if (metric.score !== null) scores[metric.dimension] = metric.score;
  }
  const scored = OVERALL in scores;
  const live = result.liveEvidence ?? {};
  return {
    questionId: question.id,
    question: question.question,
    expectedAnswer: question.expectedAnswer,
    keywords: question.keywords,
    reviewed: question.reviewed,
    passed: result.passed,
    score: scored ? scores[OVERALL]! : null,
    scores,
    answer: typeof live.answer === 'string' ? live.answer : undefined,
    sourceCount: typeof live.sourceCount === 'number' ? live.sourceCount : undefined,
    totalMs: typeof live.totalMs === 'number' ? live.totalMs : undefined,
    // A question without a score never reached scoring: the RAG call failed.
    error: scored ? undefined : result.failureReason ?? 'RAG 服务调用失败',
  };
}

/** Mean per dimension over the questions that have that dimension. */
export function summarizeDimensions(cases: EvalCaseReport[]): EvalDimension[] {
  const sums = new Map<string, { total: number; count: number }>();
  for (const c of cases) {
    for (const [dimension, score] of Object.entries(c.scores)) {
      const entry = sums.get(dimension) ?? { total: 0, count: 0 };
      entry.total += score;
      entry.count += 1;
      sums.set(dimension, entry);
    }
  }
  return [...sums].map(([dimension, { total, count }]) => ({
    dimension,
    score: total / count,
    sampleCount: count,
  }));
}

export function buildReport(
  base: Pick<EvalRunReport, 'runId' | 'kbId' | 'name' | 'target' | 'startedAt' | 'endedAt'>,
  cases: EvalCaseReport[],
  options: { mockJudge: boolean },
): EvalRunReport {
  const dimensions = summarizeDimensions(cases);
  const errored = cases.filter((c) => c.score === null).length;
  const passed = cases.filter((c) => c.passed).length;
  const unreviewed = cases.filter((c) => !c.reviewed).length;

  const notes: string[] = [];
  if (options.mockJudge) {
    notes.push('模型裁判处于模拟模式（没有配置模型 API Key），忠实度和答案正确性的分数不可信。');
  }
  if (errored > 0) {
    notes.push(`${errored} 道题调用 RAG 服务失败，没有得分，不计入综合分。`);
  }
  if (unreviewed > 0) {
    notes.push(`${cases.length} 道题中有 ${unreviewed} 道由模型生成、未经人工确认。`);
  }
  if (cases.length < 5) {
    notes.push('题目数量偏少，结论仅供参考。');
  }

  return {
    ...base,
    score: dimensions.find((d) => d.dimension === OVERALL)?.score ?? null,
    total: cases.length,
    passed,
    failed: cases.length - passed,
    errored,
    passThreshold: PASS_THRESHOLD,
    dimensions: dimensions.filter((d) => d.dimension !== OVERALL),
    cases,
    notes,
  };
}
