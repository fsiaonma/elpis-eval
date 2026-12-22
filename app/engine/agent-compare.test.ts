import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { AgentError, SCORER, type AgentBatch, type AgentReport, type Change } from '../domain/agent-eval';
import { agentSamples } from '../domain/agent-samples';
import { snapshotOf } from '../domain/agent-snapshot';
import { evaluateAgent } from './agent-eval';
import { compareAgent } from './agent-compare';
import { runEvaluation } from './evaluation-engine';
import { answerKeywordHit, contextPrecision, contextRecall } from './rag-metrics';
import { buildReport, toCaseReport } from '../rag-eval/report';
import type { CaseResult, EvaluationCase, ProjectProfile } from '../domain/types';
import type { BankQuestion } from '../question-bank/types';

const PROJECT = '11111111-1111-4111-8111-111111111111';

function reportOf(batch: AgentBatch, extras: Partial<AgentReport> = {}): AgentReport {
  return {
    kind: 'agent',
    schemaVersion: 1,
    status: 'completed',
    projectId: PROJECT,
    projectName: 'g2',
    runId: extras.runId ?? 'run-base',
    createdAt: '2026-12-22T00:00:00.000Z',
    suite: batch.suite,
    synthetic: batch.synthetic === true,
    variant: batch.variant,
    snapshot: snapshotOf(batch),
    scorer: SCORER,
    ...evaluateAgent(batch),
    ...extras,
  };
}

function changeOf(result: ReturnType<typeof compareAgent>, caseId: string): Change {
  const found = result.cases.find((item) => item.caseId === caseId);
  assert.ok(found, `missing ${caseId}`);
  return found!.change;
}

function thrownCode(fn: () => unknown): string {
  try {
    fn();
  } catch (error) {
    assert.ok(error instanceof AgentError);
    return error.code;
  }
  assert.fail('expected AgentError');
}

test('order samples compare on the common valid intersection', () => {
  const base = reportOf(agentSamples[0], { runId: 'order-a' });
  const candidate = reportOf(agentSamples[1], { runId: 'order-b' });
  assert.equal(base.summary.passRate, 0.75);
  assert.equal(candidate.summary.passRate, 2 / 3);

  const comparison = compareAgent(base, candidate);
  assert.equal(comparison.base.runId, 'order-a');
  assert.equal(comparison.candidate.runId, 'order-b');
  assert.equal('cases' in comparison.base, false);
  assert.deepEqual(comparison.common, {
    valid: 3,
    basePassed: 2,
    candidatePassed: 2,
    baseRate: 2 / 3,
    candidateRate: 2 / 3,
    deltaPp: 0,
  });
  assert.deepEqual(comparison.counts, {
    regression: 1, fixed: 1, still_failed: 0, still_passed: 1, incomparable: 1,
  });
  assert.deepEqual(comparison.cases.map((item) => item.change), [
    'regression', 'fixed', 'still_passed', 'incomparable',
  ]);
  assert.equal(changeOf(comparison, 'order-01'), 'regression');
  assert.equal(changeOf(comparison, 'order-02'), 'fixed');
  assert.equal(changeOf(comparison, 'order-03'), 'still_passed');
  assert.equal(changeOf(comparison, 'order-04'), 'incomparable');

  const regression = comparison.cases.find((item) => item.caseId === 'order-01')!;
  assert.equal(regression.base.rules.find((rule) => rule.rule === 'stepsSucceeded')?.status, 'passed');
  assert.equal(regression.candidate.rules.find((rule) => rule.rule === 'stepsSucceeded')?.status, 'failed');
  assert.equal(regression.candidate.rules.find((rule) => rule.rule === 'stepsCalled')?.status, 'passed');
  assert.equal(regression.candidate.rules.find((rule) => rule.rule === 'outputContainsAny')?.status, 'passed');
});

test('classification samples keep rule details and a positive delta', () => {
  const comparison = compareAgent(
    reportOf(agentSamples[2], { runId: 'text-a' }),
    reportOf(agentSamples[3], { runId: 'text-b' }),
  );
  assert.equal(comparison.common.baseRate, 0.5);
  assert.equal(comparison.common.candidateRate, 1);
  assert.equal(comparison.common.deltaPp, 50);
  assert.equal(changeOf(comparison, 'text-01'), 'still_passed');
  assert.equal(changeOf(comparison, 'text-02'), 'fixed');
  const fixed = comparison.cases.find((item) => item.caseId === 'text-02')!;
  assert.equal(fixed.base.rules.find((rule) => rule.rule === 'outputNotEmpty')?.status, 'failed');
  assert.equal(fixed.candidate.rules.find((rule) => rule.rule === 'outputContainsAny')?.status, 'passed');
});

test('pairing follows caseId when report order changes', () => {
  const base = reportOf(agentSamples[0], { runId: 'order-a' });
  const shuffled = reportOf(agentSamples[1], { runId: 'order-b' });
  shuffled.cases = [...shuffled.cases].reverse();
  const comparison = compareAgent(base, shuffled);
  assert.equal(changeOf(comparison, 'order-01'), 'regression');
  assert.equal(changeOf(comparison, 'order-02'), 'fixed');
  assert.equal(comparison.common.baseRate, 2 / 3);
});

test('still_failed stays comparable and no-intersection yields null rates', () => {
  const failed: AgentBatch = {
    schemaVersion: 1,
    suite: 'g2',
    synthetic: true,
    variant: { label: 'baseline' },
    cases: [{ caseId: 'keep-fail', input: 'x', assert: { outputContainsAny: ['hit'] } }],
    observations: [{ caseId: 'keep-fail', output: 'miss' }],
  };
  const still = compareAgent(reportOf(failed, { runId: 'f1' }), reportOf({ ...failed, variant: { label: 'candidate' } }, { runId: 'f2' }));
  assert.equal(changeOf(still, 'keep-fail'), 'still_failed');
  assert.equal(still.counts.still_failed, 1);
  assert.equal(still.common.deltaPp, 0);

  const left: AgentBatch = {
    ...failed,
    cases: [
      { caseId: 'only-base', input: 'a', assert: { outputNotEmpty: true } },
      { caseId: 'only-cand', input: 'b', assert: { outputNotEmpty: true } },
    ],
    observations: [{ caseId: 'only-base', output: 'ok' }],
  };
  const right: AgentBatch = {
    ...left,
    variant: { label: 'candidate' },
    observations: [{ caseId: 'only-cand', output: 'ok' }],
  };
  const none = compareAgent(reportOf(left, { runId: 'n1' }), reportOf(right, { runId: 'n2' }));
  assert.equal(none.common.valid, 0);
  assert.equal(none.common.baseRate, null);
  assert.equal(none.common.candidateRate, null);
  assert.equal(none.common.deltaPp, null);
  assert.equal(none.counts.incomparable, 2);
  assert.ok(none.cases.every((item) => item.change === 'incomparable'));
});

test('wrong project, suite, snapshot and incomplete reports are rejected', () => {
  const base = reportOf(agentSamples[0], { runId: 'order-a' });
  const candidate = reportOf(agentSamples[1], { runId: 'order-b' });

  assert.equal(thrownCode(() => compareAgent(base, { ...candidate, projectId: '22222222-2222-4222-8222-222222222222' })), 'PROJECT');
  assert.equal(thrownCode(() => compareAgent(base, { ...candidate, suite: 'other-suite' })), 'SUITE');

  const changed = structuredClone(agentSamples[1]);
  changed.cases[0].input += '?';
  assert.equal(thrownCode(() => compareAgent(base, reportOf(changed, { runId: 'snap' }))), 'SNAPSHOT');

  const incomplete = { ...candidate, status: 'completed' as const, cases: [] };
  assert.equal(thrownCode(() => compareAgent(base, incomplete)), 'INCOMPLETE');
});

test('legacy structural, RAG metrics and frozen report stay unchanged', async () => {
  const profile: ProjectProfile = {
    projectName: 'compat',
    description: 'compat profile for structural checks',
    languages: ['TypeScript'],
    frameworks: ['Elpis Framework'],
    architecture: [],
    coreModules: ['app/modules/'],
    aiCapabilities: ['mixed_ai_application'],
    models: [],
    agents: [],
    tools: [],
    skills: [],
    dataSources: [],
    apiEndpoints: [],
    runtimeEntry: ['server.js'],
    dependencies: ['@fsiaonma/elpis'],
    externalServices: [],
    evaluationOpportunities: ['artifact'],
    evidence: [],
  };
  const structural: EvaluationCase = {
    id: 'art-1',
    projectId: 'compat',
    evaluationType: 'artifact',
    input: { task: 'core_modules_coverage' },
    tags: ['structural'],
    metadata: { execution: 'structural' },
    assertions: [{ type: 'json_schema', config: { path: 'coreModules', minItems: 1 } }],
    provenance: { aiGenerated: false, sourceEvidence: [], confidence: 0.9, reviewStatus: 'approved' },
  };
  const liveRag: EvaluationCase = {
    id: 'rag-1',
    projectId: 'compat',
    evaluationType: 'dataset',
    input: { question: '年假' },
    tags: ['live-rag'],
    metadata: { execution: 'live_rag' },
    provenance: { aiGenerated: false, sourceEvidence: [], confidence: 1, reviewStatus: 'approved' },
  };
  const { report } = await runEvaluation({
    projectId: 'compat',
    profile,
    cases: [structural, liveRag],
    ragTarget: null,
    evalMockMode: true,
  });
  assert.equal(report.overview.passed, 1);
  assert.equal(report.overview.skipped, 1);
  assert.equal(report.sections.structural.score, 1);
  assert.equal(report.sections.ragQuality.status, 'skipped');

  const metricsInput = {
    question: '年假',
    answer: '10 天',
    retrievedTexts: ['员工每年享有 10 天带薪年假'],
    referenceContexts: ['10 天', '年假'],
    expectedAnswer: '10',
    expectedPatterns: ['10'],
  };
  assert.ok(contextRecall(metricsInput) >= 1);
  assert.ok(contextPrecision(metricsInput) >= 1);
  assert.ok(answerKeywordHit(metricsInput) >= 1);

  const fixture = JSON.parse(readFileSync(join(process.cwd(), 'scripts/fixtures/legacy.report.json'), 'utf8'));
  assert.equal(fixture.score, 0.7);
  assert.equal(fixture.passThreshold, 0.65);
  assert.equal(fixture.errored, 1);

  const question = (id: string, reviewed = true): BankQuestion => ({
    id, question: `问题 ${id}`, expectedAnswer: '答案', evidence: '依据', keywords: ['答案'],
    origin: 'generated', reviewed, enabled: true, createdAt: '2026-01-01T00:00:00.000Z',
  });
  const scored = (id: string, recall: number, overall: number): CaseResult => ({
    caseId: id, passed: overall >= 0.65, skipped: false, notApplicable: false, verifiedFinding: true,
    metrics: [
      { dimension: 'context_recall', score: recall, sampleCount: 1, confidence: 1, status: 'ok' },
      { dimension: 'rag_quality_aggregate', score: overall, sampleCount: 1, confidence: 1, status: 'ok' },
    ],
    liveEvidence: { answer: '回答', sourceCount: 5, totalMs: 1200 },
  });
  const rebuilt = buildReport(
    {
      runId: 'run-1', kbId: 'kb-1', name: '评测',
      target: { baseUrl: 'http://rag', knowledgeBaseId: 'remote-1', topK: 5 },
      startedAt: '2026-01-01T00:00:00.000Z', endedAt: '2026-01-01T00:01:00.000Z',
    },
    [
      toCaseReport(question('a'), scored('a', 1, 0.9)),
      toCaseReport(question('b', false), scored('b', 0, 0.5)),
      toCaseReport(question('c'), {
        caseId: 'c', passed: false, skipped: false, notApplicable: false, verifiedFinding: true,
        metrics: [], failureType: 'rag_api', failureReason: 'fetch failed',
      }),
    ],
    { mockJudge: false },
  );
  assert.equal(rebuilt.score, 0.7);
  assert.equal(rebuilt.passThreshold, 0.65);
  assert.equal(rebuilt.errored, 1);
});
