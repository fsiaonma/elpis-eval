import { test } from 'node:test';
import assert from 'node:assert/strict';
import { answerKeywordHit, contextPrecision, contextRecall } from './rag-metrics';

test('context metrics on handbook-like retrieval', () => {
  const input = {
    question: '年假',
    answer: '10 天',
    retrievedTexts: ['员工每年享有 10 天带薪年假'],
    referenceContexts: ['10 天', '年假'],
    expectedAnswer: '10',
    expectedPatterns: ['10'],
  };
  assert.ok(contextRecall(input) >= 1);
  assert.ok(contextPrecision(input) >= 1);
  assert.ok(answerKeywordHit(input) >= 1);
});