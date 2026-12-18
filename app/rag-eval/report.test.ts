import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { CaseResult } from '../domain/types';
import type { BankQuestion } from '../question-bank/types';
import { buildReport, toCaseReport } from './report';

const question = (id: string, reviewed = true): BankQuestion => ({
  id,
  question: `问题 ${id}`,
  expectedAnswer: '答案',
  evidence: '依据',
  keywords: ['答案'],
  origin: 'generated',
  reviewed,
  enabled: true,
  createdAt: '2026-01-01T00:00:00.000Z',
});

const scored = (id: string, recall: number, overall: number): CaseResult => ({
  caseId: id,
  passed: overall >= 0.65,
  skipped: false,
  notApplicable: false,
  verifiedFinding: true,
  metrics: [
    { dimension: 'context_recall', score: recall, sampleCount: 1, confidence: 1, status: 'ok' },
    { dimension: 'rag_quality_aggregate', score: overall, sampleCount: 1, confidence: 1, status: 'ok' },
  ],
  liveEvidence: { answer: '回答', sourceCount: 5, totalMs: 1200 },
});

const errored = (id: string): CaseResult => ({
  caseId: id,
  passed: false,
  skipped: false,
  notApplicable: false,
  verifiedFinding: true,
  metrics: [],
  failureType: 'rag_api',
  failureReason: 'fetch failed',
});

const base = {
  runId: 'run-1',
  kbId: 'kb-1',
  name: '评测',
  target: { baseUrl: 'http://rag', knowledgeBaseId: 'remote-1', topK: 5 },
  startedAt: '2026-01-01T00:00:00.000Z',
  endedAt: '2026-01-01T00:01:00.000Z',
};

test('a scored question carries its answer and scores; a failed call carries the error', () => {
  const ok = toCaseReport(question('a'), scored('a', 1, 0.8));
  assert.equal(ok.score, 0.8);
  assert.equal(ok.answer, '回答');
  assert.equal(ok.error, undefined);

  const bad = toCaseReport(question('b'), errored('b'));
  assert.equal(bad.score, null);
  assert.equal(bad.passed, false);
  assert.equal(bad.error, 'fetch failed');
});

test('the report averages scored questions only and counts failed calls separately', () => {
  const cases = [
    toCaseReport(question('a'), scored('a', 1, 0.9)),
    toCaseReport(question('b', false), scored('b', 0, 0.5)),
    toCaseReport(question('c'), errored('c')),
  ];
  const report = buildReport(base, cases, { mockJudge: false });

  assert.equal(report.total, 3);
  assert.equal(report.passed, 1);
  assert.equal(report.failed, 2);
  assert.equal(report.errored, 1);
  assert.equal(report.score, 0.7);
  assert.deepEqual(report.dimensions, [{ dimension: 'context_recall', score: 0.5, sampleCount: 2 }]);
  assert.ok(report.notes.some((n) => n.includes('1 道题调用 RAG 服务失败')));
  assert.ok(report.notes.some((n) => n.includes('1 道由模型生成')));
});
