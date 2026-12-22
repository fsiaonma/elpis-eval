// Integration fixture only. Run a real 2.2.0 graph with a scripted planner,
// an in-process tool and ephemeral memory. No model client or external tools.
const assert = require('node:assert/strict');
const path = require('node:path');
const { LangGraphOrchestratorService } = require('@fsiaonma/elpis/nest');
// ExecutorService isn't exported from the public barrel in 2.2.0.
const root = path.dirname(require.resolve('@fsiaonma/elpis'));
const { ExecutorService } = require(path.join(root, 'dist/ai/tool/executor.service.js'));

module.exports = async function offlineBatch(fail) {
  const name = 'lookup_order';
  let calls = 0;
  const registry = {
    get: tool => tool === name ? {
      async execute() {
        calls++;
        if (fail) throw new Error('PRIVATE_EXECUTOR_MARKER');
        return 'PRIVATE_RESULT_MARKER';
      },
    } : undefined,
  };
  const planner = {
    async plan() {
      const action = calls ? { type: 'final', output: '已发货' } :
        { type: 'tool', name, args: { order: 'PRIVATE_ARG_MARKER' } };
      return { action, response: { role: 'assistant', content: action.output ?? '' } };
    },
  };
  const runtime = new LangGraphOrchestratorService(
    { get: () => undefined },
    { get: agent => ({ name: agent, tools: [name], skills: [], prompt: 'Synthetic order test' }) },
    planner, new ExecutorService({}, registry), { check: () => ({ safe: true }) },
    { createRun: () => 'offline', addStep() {}, finalize() {}, close() {} },
    { ensureThread: () => 'thread', buildContextMessages: () => [], appendTurn: base => base, truncate: xs => xs },
    { load: async () => null, save: async () => {} },
  );
  const input = '查询合成订单';
  const run = await runtime.run('offline-order', input);
  assert.equal(calls, 1);
  assert.equal(run.output, '已发货');
  assert.deepEqual(run.steps.map(s => s.type), ['plan', 'tool', 'observe', 'plan', 'final']);
  const steps = run.steps.filter(s => ['plan', 'tool'].includes(s.type)).map(s =>
    s.type === 'plan' ? { type: 'plan' } : {
      type: s.type, name: s.name, ...(s.error ? { error: { code: s.error.code } } : {}),
    });
  assert.equal(steps[1].error?.code, fail ? 'TOOL_ERROR' : undefined);
  const batch = {
    schemaVersion: 1, synthetic: true, suite: 'offline-elpis', variant: { label: fail ? 'throw' : 'ok' },
    cases: [{ caseId: 'offline-01', input, assert: {
      stepsCalled: [name], stepsSucceeded: [name], outputContainsAny: ['已发货'],
    } }],
    observations: [{ caseId: 'offline-01', output: run.output, steps }],
  };
  assert.doesNotMatch(JSON.stringify(batch), /PRIVATE_/);
  return batch;
};
