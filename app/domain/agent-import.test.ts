import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LIMITS, type AgentStep } from './agent-eval';
import { preflightAgent, validateBatch } from './agent-import';
import { agentSamples } from './agent-samples';
import { snapshotOf } from './agent-snapshot';

test('preflight enforces byte, case, output, total step and nesting limits inclusively', () => {
  const sample = agentSamples[1];
  const raw = JSON.stringify(sample);
  const padded = raw + ' '.repeat(LIMITS.bytes - Buffer.byteLength(raw));
  assert.deepEqual(preflightAgent(padded).missing, ['order-04']);
  assert.throws(() => preflightAgent(padded + ' '), /TOO_LARGE/);
  assert.throws(() => preflightAgent('{'), /INVALID:batch:json/);
  const cases = Array.from({ length: 101 }, (_, i) => ({ caseId: String(i), input: 'x', assert: { outputNotEmpty: true } }));
  validateBatch({ ...sample, cases: cases.slice(1), observations: [] });
  assert.throws(() => validateBatch({ ...sample, cases, observations: [] }), /INVALID/);
  const check = (steps: AgentStep[], output = '') => validateBatch({
    ...sample, observations: [{ caseId: 'order-01', steps, output }],
  });
  check([], 'x'.repeat(8192));
  assert.throws(() => check([], 'x'.repeat(8193)), /INVALID/);
  const nest = (steps: AgentStep[]): AgentStep[] => [{ type: 'delegation', steps }];
  const leaf: AgentStep[] = [{ type: 'plan' }];
  check(nest(nest(nest(leaf))));
  assert.throws(() => check(nest(nest(nest(nest(leaf))))), /INVALID/);
  check(nest(Array(99).fill(leaf[0])));
  assert.throws(() => check(nest(Array(100).fill(leaf[0]))), /INVALID/);
});

test('snapshot ignores order, labels and observations but binds input and rules', () => {
  const changed = structuredClone(agentSamples[1]);
  const expected = snapshotOf(agentSamples[0]);
  changed.cases.reverse();
  assert.equal(snapshotOf(changed), expected);
  changed.cases[0].input += '?';
  assert.notEqual(snapshotOf(changed), expected);
  changed.cases[0].input = agentSamples[0].cases[3].input;
  changed.cases[0].assert.outputContainsAny = ['different'];
  assert.notEqual(snapshotOf(changed), expected);
});
