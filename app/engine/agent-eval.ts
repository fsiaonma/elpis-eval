import { runAssertions, type AssertSpec } from '@fsiaonma/elpis/nest';
import {
  AgentError,
  type AgentBatch,
  type AgentEvaluation,
  type AgentResult,
  type AgentRule,
  type AgentStep,
  type RuleResult,
  type Score,
  type Verdict,
} from '../domain/agent-eval';

const RULES: AgentRule[] = ['stepsCalled', 'stepsSucceeded', 'outputNotEmpty', 'outputContainsAny'];

type Observation = AgentBatch['observations'][number];

export function evaluateAgent(batch: AgentBatch): AgentEvaluation {
  try {
    const byId = new Map(batch.observations.map((item) => [item.caseId, item]));
    const cases = batch.cases.map((item) => evaluateCase(item, byId.get(item.caseId)));
    return { summary: summarize(cases), cases };
  } catch (error) {
    if (error instanceof AgentError) throw error;
    throw new AgentError('ENGINE');
  }
}

function evaluateCase(item: AgentBatch['cases'][number], record: Observation | undefined): AgentResult {
  const rules = RULES.flatMap((rule) => {
    const expected = item.assert[rule];
    return expected === undefined ? [] : [evaluateRule(rule, expected, record)];
  });
  const result: AgentResult = { caseId: item.caseId, status: caseStatus(rules), rules };
  if (record?.output !== undefined) result.outputLength = record.output.length;
  return result;
}

function evaluateRule(rule: AgentRule, expected: true | string[], record: Observation | undefined): RuleResult {
  if (!record) {
    return { rule, expected, status: 'insufficient_data', reason: 'missing_record', evidence: [] };
  }

  const needsOutput = rule === 'outputNotEmpty' || rule === 'outputContainsAny';
  const needsSteps = rule === 'stepsCalled' || rule === 'stepsSucceeded';
  if (needsOutput && record.output === undefined) {
    return { rule, expected, status: 'insufficient_data', reason: 'missing_output', evidence: [] };
  }
  if (needsSteps && record.steps === undefined) {
    return { rule, expected, status: 'insufficient_data', reason: 'missing_steps', evidence: [] };
  }

  const spec = { [rule]: expected } as AssertSpec;
  const framework = runAssertions(
    { output: record.output ?? '', steps: (record.steps ?? []) as Array<Record<string, unknown>> },
    spec,
  );
  const evidence = needsSteps ? relatedCalls(record.steps ?? [], expected as string[]) : [];
  if (framework.pass) return { rule, expected, status: 'passed', evidence };
  return { rule, expected, status: 'failed', reason: failReason(rule), evidence };
}

function failReason(rule: AgentRule): NonNullable<RuleResult['reason']> {
  if (rule === 'stepsCalled') return 'not_called';
  if (rule === 'stepsSucceeded') return 'not_succeeded';
  if (rule === 'outputNotEmpty') return 'empty';
  return 'no_match';
}

function caseStatus(rules: RuleResult[]): Verdict {
  if (rules.some((rule) => rule.status === 'failed')) return 'failed';
  if (rules.some((rule) => rule.status === 'insufficient_data')) return 'insufficient_data';
  return 'passed';
}

function relatedCalls(steps: AgentStep[], names: string[]): RuleResult['evidence'] {
  const wanted = new Set(names);
  const evidence: RuleResult['evidence'] = [];
  const walk = (list: AgentStep[], prefix: string) => {
    list.forEach((step, index) => {
      const path = `${prefix}[${index}]`;
      if (step.type === 'delegation') {
        walk(step.steps, `${path}.steps`);
        return;
      }
      if ((step.type === 'tool' || step.type === 'skill') && wanted.has(step.name)) {
        evidence.push({
          path,
          type: step.type,
          name: step.name,
          ...(step.error?.code ? { errorCode: step.error.code } : {}),
        });
      }
    });
  };
  walk(steps, 'steps');
  return evidence;
}

function summarize(cases: AgentResult[]): Score {
  const passed = cases.filter((item) => item.status === 'passed').length;
  const failed = cases.filter((item) => item.status === 'failed').length;
  const insufficient = cases.filter((item) => item.status === 'insufficient_data').length;
  const valid = passed + failed;
  const total = cases.length;
  return {
    total,
    passed,
    failed,
    insufficient,
    valid,
    passRate: valid === 0 ? null : passed / valid,
    coverage: total === 0 ? 0 : valid / total,
  };
}
