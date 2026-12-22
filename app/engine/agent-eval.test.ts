import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runAssertions } from '@fsiaonma/elpis/nest';
import { agentSamples } from '../domain/agent-samples';
import type { AgentBatch, AgentResult, AgentStep, RuleResult } from '../domain/agent-eval';
import { evaluateAgent } from './agent-eval';
import { runEvaluation } from './evaluation-engine';
import { generateCasesFromProfile } from '../dataset/dataset-generator';
import type { EvaluationCase, ProjectProfile } from '../domain/types';

const orderAssert = {
  stepsCalled: ['lookup_order'],
  stepsSucceeded: ['lookup_order'],
  outputContainsAny: ['已发货'],
};

function batch(partial: Partial<AgentBatch> & Pick<AgentBatch, 'cases' | 'observations'>): AgentBatch {
  return {
    schemaVersion: 1,
    suite: 'g1',
    synthetic: true,
    variant: { label: 'baseline' },
    ...partial,
  };
}

function ruleOf(result: AgentResult, rule: RuleResult['rule']): RuleResult {
  const found = result.rules.find((item) => item.rule === rule);
  assert.ok(found, `missing rule ${rule}`);
  return found!;
}

function evidenceKeys(item: RuleResult['evidence'][number]): string[] {
  return Object.keys(item).sort();
}

test('frozen samples match Elpis 2.2.0 and the contracted rates', () => {
  const expectedStatus = [
    ['passed', 'failed', 'passed', 'passed'],
    ['failed', 'passed', 'passed', 'insufficient_data'],
    ['passed', 'failed'],
    ['passed', 'passed'],
  ] as const;
  const expectedScore = [
    { passed: 3, failed: 1, insufficient: 0, valid: 4, passRate: 0.75, coverage: 1 },
    { passed: 2, failed: 1, insufficient: 1, valid: 3, passRate: 2 / 3, coverage: 0.75 },
    { passed: 1, failed: 1, insufficient: 0, valid: 2, passRate: 0.5, coverage: 1 },
    { passed: 2, failed: 0, insufficient: 0, valid: 2, passRate: 1, coverage: 1 },
  ];

  agentSamples.forEach((sample, i) => {
    const evaluation = evaluateAgent(sample);
    assert.deepEqual(evaluation.cases.map((c) => c.status), [...expectedStatus[i]]);
    assert.equal(evaluation.summary.total, sample.cases.length);
    assert.deepEqual(
      {
        passed: evaluation.summary.passed,
        failed: evaluation.summary.failed,
        insufficient: evaluation.summary.insufficient,
        valid: evaluation.summary.valid,
        passRate: evaluation.summary.passRate,
        coverage: evaluation.summary.coverage,
      },
      expectedScore[i],
    );

    sample.cases.forEach((c, j) => {
      const record = sample.observations.find((o) => o.caseId === c.caseId);
      const result = evaluation.cases[j]!;
      assert.equal(result.caseId, c.caseId);
      if (!record) {
        assert.equal(result.status, 'insufficient_data');
        assert.ok(result.rules.every((r) => r.status === 'insufficient_data' && r.reason === 'missing_record'));
        assert.equal(result.outputLength, undefined);
        return;
      }
      assert.equal(result.outputLength, record.output?.length);
      for (const [rule, expected] of Object.entries(c.assert) as [RuleResult['rule'], true | string[]][]) {
        const detail = ruleOf(result, rule);
        assert.deepEqual(detail.expected, expected);
        const needsOutput = rule === 'outputNotEmpty' || rule === 'outputContainsAny';
        const needsSteps = rule === 'stepsCalled' || rule === 'stepsSucceeded';
        if (needsOutput && record.output === undefined) {
          assert.equal(detail.status, 'insufficient_data');
          assert.equal(detail.reason, 'missing_output');
          continue;
        }
        if (needsSteps && record.steps === undefined) {
          assert.equal(detail.status, 'insufficient_data');
          assert.equal(detail.reason, 'missing_steps');
          continue;
        }
        const framework = runAssertions(
          { output: record.output ?? '', steps: (record.steps ?? []) as Array<Record<string, unknown>> },
          { [rule]: expected },
        );
        assert.equal(detail.status, framework.pass ? 'passed' : 'failed');
      }
    });
  });
});

test('plan mentions, unregistered tools and name substrings are not calls', () => {
  const cases: AgentBatch['cases'] = [
    { caseId: 'plan', input: 'plan', assert: { stepsCalled: ['lookup_order'], stepsSucceeded: ['lookup_order'] } },
    { caseId: 'missing-tool', input: 'missing', assert: { stepsCalled: ['lookup_order'] } },
    { caseId: 'substr', input: 'substr', assert: { stepsCalled: ['lookup_order'] } },
  ];
  const evaluation = evaluateAgent(batch({
    cases,
    observations: [
      { caseId: 'plan', output: 'ok', steps: [{ type: 'plan', name: 'lookup_order' }] },
      { caseId: 'missing-tool', output: 'ok', steps: [{ type: 'tool', name: 'lookup_order', error: { code: 'TOOL_NOT_FOUND' } }] },
      { caseId: 'substr', output: 'ok', steps: [{ type: 'tool', name: 'lookup_order_v2' }] },
    ],
  }));

  assert.equal(evaluation.cases[0]!.status, 'failed');
  assert.equal(ruleOf(evaluation.cases[0]!, 'stepsCalled').reason, 'not_called');
  assert.deepEqual(ruleOf(evaluation.cases[0]!, 'stepsCalled').evidence, []);
  assert.equal(evaluation.cases[1]!.status, 'failed');
  assert.equal(ruleOf(evaluation.cases[1]!, 'stepsCalled').reason, 'not_called');
  assert.deepEqual(ruleOf(evaluation.cases[1]!, 'stepsCalled').evidence, [
    { path: 'steps[0]', type: 'tool', name: 'lookup_order', errorCode: 'TOOL_NOT_FOUND' },
  ]);
  assert.equal(evaluation.cases[2]!.status, 'failed');
  assert.deepEqual(ruleOf(evaluation.cases[2]!, 'stepsCalled').evidence, []);
});

test('thrown errors count as called, retries and nested delegation can succeed', () => {
  const evaluation = evaluateAgent(batch({
    cases: [
      { caseId: 'throw', input: 'throw', assert: orderAssert },
      { caseId: 'retry', input: 'retry', assert: orderAssert },
      { caseId: 'nested', input: 'nested', assert: orderAssert },
      { caseId: 'skill', input: 'skill', assert: { stepsCalled: ['classify'], stepsSucceeded: ['classify'] } },
    ],
    observations: [
      {
        caseId: 'throw',
        output: '订单已发货',
        steps: [{ type: 'tool', name: 'lookup_order', error: { code: 'TOOL_ERROR' } }],
      },
      {
        caseId: 'retry',
        output: '订单已发货',
        steps: [
          { type: 'tool', name: 'lookup_order', error: { code: 'TOOL_ERROR' } },
          { type: 'tool', name: 'other_tool' },
          { type: 'tool', name: 'lookup_order' },
        ],
      },
      {
        caseId: 'nested',
        output: '订单已发货',
        steps: [{
          type: 'delegation',
          steps: [
            { type: 'plan', name: 'lookup_order' },
            { type: 'skill', name: 'classify' },
            { type: 'tool', name: 'lookup_order' },
          ],
        }],
      },
      {
        caseId: 'skill',
        output: 'ok',
        steps: [{ type: 'skill', name: 'classify', error: { code: 'SKILL_ERROR' } }],
      },
    ],
  }));

  const thrown = evaluation.cases[0]!;
  assert.equal(thrown.status, 'failed');
  assert.equal(ruleOf(thrown, 'stepsCalled').status, 'passed');
  assert.equal(ruleOf(thrown, 'stepsSucceeded').status, 'failed');
  assert.equal(ruleOf(thrown, 'stepsSucceeded').reason, 'not_succeeded');
  assert.equal(ruleOf(thrown, 'outputContainsAny').status, 'passed');
  assert.deepEqual(ruleOf(thrown, 'stepsCalled').evidence, [
    { path: 'steps[0]', type: 'tool', name: 'lookup_order', errorCode: 'TOOL_ERROR' },
  ]);

  const retry = evaluation.cases[1]!;
  assert.equal(retry.status, 'passed');
  assert.deepEqual(ruleOf(retry, 'stepsSucceeded').evidence, [
    { path: 'steps[0]', type: 'tool', name: 'lookup_order', errorCode: 'TOOL_ERROR' },
    { path: 'steps[2]', type: 'tool', name: 'lookup_order' },
  ]);

  const nested = evaluation.cases[2]!;
  assert.equal(nested.status, 'passed');
  assert.deepEqual(ruleOf(nested, 'stepsCalled').evidence, [
    { path: 'steps[0].steps[2]', type: 'tool', name: 'lookup_order' },
  ]);

  const skill = evaluation.cases[3]!;
  assert.equal(ruleOf(skill, 'stepsCalled').status, 'passed');
  assert.equal(ruleOf(skill, 'stepsSucceeded').status, 'failed');
});

test('empty arrays and empty output are evidence; missing fields are not', () => {
  const evaluation = evaluateAgent(batch({
    cases: [
      { caseId: 'empty-steps', input: 'a', assert: { stepsCalled: ['lookup_order'] } },
      { caseId: 'empty-output', input: 'b', assert: { outputNotEmpty: true, outputContainsAny: ['refund'] } },
      { caseId: 'missing-steps', input: 'c', assert: { stepsCalled: ['lookup_order'], outputContainsAny: ['ok'] } },
      { caseId: 'missing-output', input: 'd', assert: { outputNotEmpty: true } },
      { caseId: 'fail-over-missing', input: 'e', assert: { stepsCalled: ['lookup_order'], outputContainsAny: ['已发货'] } },
    ],
    observations: [
      { caseId: 'empty-steps', output: 'ok', steps: [] },
      { caseId: 'empty-output', output: '' },
      { caseId: 'missing-steps', output: 'ok' },
      { caseId: 'missing-output', steps: [] },
      { caseId: 'fail-over-missing', output: '未发货' },
    ],
  }));

  assert.equal(evaluation.cases[0]!.status, 'failed');
  assert.equal(ruleOf(evaluation.cases[0]!, 'stepsCalled').reason, 'not_called');
  assert.equal(evaluation.cases[1]!.status, 'failed');
  assert.equal(ruleOf(evaluation.cases[1]!, 'outputNotEmpty').reason, 'empty');
  assert.equal(ruleOf(evaluation.cases[1]!, 'outputContainsAny').reason, 'no_match');
  assert.equal(evaluation.cases[1]!.outputLength, 0);
  assert.equal(evaluation.cases[2]!.status, 'insufficient_data');
  assert.equal(ruleOf(evaluation.cases[2]!, 'stepsCalled').reason, 'missing_steps');
  assert.equal(ruleOf(evaluation.cases[2]!, 'outputContainsAny').status, 'passed');
  assert.equal(evaluation.cases[3]!.status, 'insufficient_data');
  assert.equal(ruleOf(evaluation.cases[3]!, 'outputNotEmpty').reason, 'missing_output');
  assert.equal(evaluation.cases[4]!.status, 'failed');
  assert.equal(ruleOf(evaluation.cases[4]!, 'outputContainsAny').reason, 'no_match');
  assert.equal(ruleOf(evaluation.cases[4]!, 'stepsCalled').reason, 'missing_steps');
});

test('zero valid denominator yields null passRate and keeps coverage', () => {
  const evaluation = evaluateAgent(batch({
    cases: [{ caseId: 'only', input: 'x', assert: { outputNotEmpty: true } }],
    observations: [],
  }));
  assert.equal(evaluation.summary.total, 1);
  assert.equal(evaluation.summary.valid, 0);
  assert.equal(evaluation.summary.insufficient, 1);
  assert.equal(evaluation.summary.passRate, null);
  assert.equal(evaluation.summary.coverage, 0);
  assert.equal(evaluation.cases[0]!.status, 'insufficient_data');
});

test('evidence keeps only related calls and allowed fields', () => {
  const steps: AgentStep[] = [
    { type: 'tool', name: 'unrelated' },
    { type: 'tool', name: 'lookup_order', error: { code: 'TOOL_ERROR' } },
  ];
  const evaluation = evaluateAgent(batch({
    cases: [{ caseId: 'ev', input: 'x', assert: { stepsCalled: ['lookup_order'] } }],
    observations: [{ caseId: 'ev', output: 'secret-output-should-not-leak', steps }],
  }));
  const evidence = ruleOf(evaluation.cases[0]!, 'stepsCalled').evidence;
  assert.equal(evidence.length, 1);
  assert.deepEqual(evidenceKeys(evidence[0]!), ['errorCode', 'name', 'path', 'type']);
  assert.equal(JSON.stringify(evaluation).includes('secret-output-should-not-leak'), false);
  assert.equal(evaluation.cases[0]!.outputLength, 'secret-output-should-not-leak'.length);
});

test('legacy auto tasks without run evidence stay unevaluated', async () => {
  const profile: ProjectProfile = {
    projectName: 'legacy-agent',
    description: 'synthetic agent profile for unevaluated tasks',
    languages: ['TypeScript'],
    frameworks: ['Elpis Framework'],
    architecture: [],
    coreModules: ['app/modules/'],
    aiCapabilities: ['agent_application'],
    models: [],
    agents: ['order-agent'],
    tools: ['lookup_order'],
    skills: [],
    dataSources: [],
    apiEndpoints: [],
    runtimeEntry: ['server.js'],
    dependencies: ['@fsiaonma/elpis'],
    externalServices: [],
    evaluationOpportunities: ['task'],
    evidence: [],
  };
  const generated = generateCasesFromProfile('proj-legacy', profile, ['task']);
  assert.equal(generated.length, 1);
  assert.equal(generated[0]!.evaluationType, 'task');

  const stored: EvaluationCase = {
    ...generated[0]!,
    metadata: { execution: 'structural' },
    tags: ['structural', 'auto-generated'],
  };

  const { result, report } = await runEvaluation({
    projectId: 'proj-legacy',
    profile,
    cases: [generated[0]!, stored],
    ragTarget: null,
    evalMockMode: true,
  });

  for (const item of result.caseResults) {
    assert.equal(item.notApplicable, true);
    assert.equal(item.passed, false);
    assert.equal(item.skipped, false);
    assert.equal(item.metrics[0]?.score, null);
  }
  assert.equal(report.overview.passed, 0);
  assert.equal(report.overview.failed, 0);
  assert.equal(report.overview.notApplicable, 2);
  assert.equal(report.failures.length, 0);
});
