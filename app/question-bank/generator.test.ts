import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkQuestion, planGeneration, splitIntoChunks } from './generator';

const CHUNK = '员工每年享有 10 天带薪年假。\n入职满一年后可以使用全部年假。';

test('checkQuestion keeps a grounded, self-contained question', () => {
  const q = checkQuestion(
    {
      question: '公司员工每年有多少天带薪年假？',
      answer: '10 天',
      // Whitespace differs from the chunk; matching ignores it.
      evidence: '员工每年享有10天带薪年假。',
      keywords: ['10', '不在原文里的词'],
    },
    CHUNK,
  );
  assert.deepEqual(q?.keywords, ['10']);
  assert.equal(q?.expectedAnswer, '10 天');
});

test('checkQuestion rejects ungrounded or context-dependent questions', () => {
  const base = { question: '公司员工每年有多少天带薪年假？', answer: '10 天', evidence: '员工每年享有 10 天带薪年假。', keywords: ['10'] };
  assert.equal(checkQuestion({ ...base, evidence: '员工每年享有 15 天带薪年假。' }, CHUNK), null);
  assert.equal(checkQuestion({ ...base, keywords: ['15'] }, CHUNK), null);
  assert.equal(checkQuestion({ ...base, question: '根据上述内容，年假有多少天？' }, CHUNK), null);
  assert.equal(checkQuestion({ ...base, answer: '' }, CHUNK), null);
});

test('planGeneration spreads questions over chunks', () => {
  const chunk = (i: number) => ({ documentId: 'd', documentName: 'd.md', text: `${i}`.padEnd(100, 'x') });
  const many = Array.from({ length: 10 }, (_, i) => chunk(i));

  const spaced = planGeneration(many, 5);
  assert.equal(spaced.length, 5);
  assert.equal(new Set(spaced.map((p) => p.chunk.text)).size, 5);

  const dense = planGeneration(many.slice(0, 2), 5);
  assert.equal(dense.reduce((sum, p) => sum + p.questions, 0), 5);

  assert.deepEqual(planGeneration([{ documentId: 'd', documentName: 'd.md', text: '太短' }], 3), []);
});

test('splitIntoChunks packs paragraphs up to the size limit', () => {
  const chunks = splitIntoChunks(['a'.repeat(60), 'b'.repeat(60), 'c'.repeat(250)].join('\n\n'), 100);
  assert.deepEqual(chunks.map((c) => c.length), [60, 60, 100, 100, 50]);
});
