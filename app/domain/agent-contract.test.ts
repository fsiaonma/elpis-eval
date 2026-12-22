import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runAssertions } from '@fsiaonma/elpis/nest';
import { batchSchema } from './agent-eval';
import { agentSamples } from './agent-samples';

test('frozen synthetic inputs agree with Elpis 2.2.0 on observed cases', () => {
  const expected = [[true, false, true, true], [false, true, true, null], [true, false], [true, true]];
  agentSamples.forEach((sample, i) => {
    const batch = batchSchema.parse(sample);
    assert.deepEqual(batch.cases.map(c => {
      const record = batch.observations.find(o => o.caseId === c.caseId);
      return record ? runAssertions({ output: record.output!, steps: record.steps ?? [] }, c.assert).pass : null;
    }), expected[i]);
  });
});

test('bad IDs, rules, references, step shapes and raw fields fail closed', () => {
  const batch = agentSamples[0];
  const c = batch.cases[0];
  const o = batch.observations[0];
  for (const patch of [
    { cases: [c, c] }, { observations: [o, o] }, { observations: [{ caseId: 'unknown' }] },
    { cases: [] }, ...[{}, { stepsCalled: [] }, { stepsContain: ['x'] }, { outputNotEmpty: false }]
      .map(rules => ({ cases: [{ ...c, assert: rules }] })),
    ...[{ type: 'other' }, { type: 'tool', name: 'x', error: {} }, { type: 'skill', name: 'x', args: {} }]
      .map(step => ({ observations: [{ ...o, steps: [step] }] })),
  ]) assert.equal(batchSchema.safeParse({ ...batch, ...patch }).success, false);
});
