import { AgentError, batchSchema, LIMITS } from './agent-eval';

function checkSize(text: string) {
  if (new TextEncoder().encode(text).length > LIMITS.bytes) throw new AgentError('TOO_LARGE');
}

export function validateBatch(value: unknown) {
  let text: string;
  try {
    text = JSON.stringify(value) ?? '';
  } catch {
    throw new AgentError('INVALID', 'batch', 'json');
  }
  checkSize(text);
  const result = batchSchema.safeParse(value);
  if (!result.success) {
    const issue = result.error.issues[0];
    const reason = issue.code === 'custom' && ['duplicate', 'unknown'].includes(issue.message)
      ? issue.message : issue.code;
    throw new AgentError('INVALID', issue.path.join('.') || 'batch', reason);
  }
  return result.data;
}

export function preflightAgent(text: string) {
  checkSize(text);
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new AgentError('INVALID', 'batch', 'json');
  }
  const batch = validateBatch(raw);
  const records = new Map(batch.observations.map(o => [o.caseId, o]));
  const missing: string[] = [];
  for (const { caseId, assert } of batch.cases) {
    const record = records.get(caseId);
    if (!record) {
      missing.push(caseId);
      continue;
    }
    if ((assert.stepsCalled || assert.stepsSucceeded) && !record.steps) missing.push(`${caseId}.steps`);
    if ((assert.outputContainsAny || assert.outputNotEmpty) && record.output === undefined) missing.push(`${caseId}.output`);
  }
  return { batch, missing };
}
