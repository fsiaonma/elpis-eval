import { createHash } from 'node:crypto';
import { SCORER, type AgentBatch } from './agent-eval';

export function snapshotOf(batch: AgentBatch): string {
  const cases = batch.cases.map(({ caseId, input, assert }) => ({
    caseId, input,
    rules: Object.entries(assert).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0)
      .map(([key, value]) => [key, Array.isArray(value) ? [...new Set(value)].sort() : value]),
  })).sort((a, b) => a.caseId < b.caseId ? -1 : a.caseId > b.caseId ? 1 : 0);
  return createHash('sha256').update(JSON.stringify([SCORER, cases])).digest('hex');
}
