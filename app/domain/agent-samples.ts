import type { AgentBatch } from './agent-eval';

const order = {
  stepsCalled: ['lookup_order'], stepsSucceeded: ['lookup_order'], outputContainsAny: ['已发货'],
};
const orders = ['A', 'B', 'C', 'D'].map((label, i) => ({
  caseId: `order-0${i + 1}`, input: `查询合成订单 ${label} 的物流状态`, assert: order,
}));
const classification: AgentBatch['cases'] = [
  { caseId: 'text-01', input: 'My package is late', assert: { outputContainsAny: ['shipping'] } },
  { caseId: 'text-02', input: 'Request a refund', assert: { outputNotEmpty: true, outputContainsAny: ['refund'] } },
];

export const agentSamples: AgentBatch[] = [
  ...['baseline', 'candidate'].map((label, index): AgentBatch => ({
    schemaVersion: 1, suite: 'order-support', synthetic: true, variant: { label, promptVersion: `p${index + 1}` },
    cases: orders,
    observations: orders.slice(0, 4 - index).map(({ caseId }, i) => ({
      caseId, output: '订单已发货',
      steps: [i === 1 - index ? { type: 'tool', name: 'lookup_order', error: { code: 'TOOL_ERROR' } }
        : { type: 'tool', name: 'lookup_order' }],
    })),
  })),
  ...['baseline', 'candidate'].map((label, index): AgentBatch => ({
    schemaVersion: 1, suite: 'text-classification', synthetic: true, variant: { label },
    cases: classification,
    observations: [{ caseId: 'text-01', output: 'shipping' }, { caseId: 'text-02', output: index ? 'refund' : '' }],
  })),
];
