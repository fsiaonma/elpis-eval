import { runAssertions, type AssertSpec } from '@fsiaonma/elpis/nest';
import type { AssertionSpec, CaseResult, EvaluationCase, MetricResult, ProjectProfile } from '../domain/types';

export interface EvalContext {
  profile: ProjectProfile;
  output?: string;
  artifact?: Record<string, unknown>;
  steps?: Array<Record<string, unknown>>;
  httpStatus?: number;
}

export function evaluateAssertions(testCase: EvaluationCase, ctx: EvalContext): CaseResult {
  const assertions = testCase.assertions ?? [];
  let passed = true;
  let failureReason: string | undefined;
  let failureType: string | undefined;

  for (const spec of assertions) {
    const r = runAssertion(spec, ctx, testCase);
    if (!r.pass) {
      passed = false;
      failureReason = r.reason;
      failureType = spec.type;
      break;
    }
  }

  return {
    caseId: testCase.id,
    passed,
    skipped: false,
    notApplicable: assertions.length === 0,
    metrics: [
      {
        dimension: testCase.evaluationType,
        score: passed ? 1 : 0,
        sampleCount: 1,
        confidence: testCase.provenance.confidence,
        status: 'ok',
      },
    ],
    failureReason,
    failureType,
    verifiedFinding: !testCase.provenance.aiGenerated && Boolean(failureReason),
  };
}

function runAssertion(
  spec: AssertionSpec,
  ctx: EvalContext,
  testCase: EvaluationCase,
): { pass: boolean; reason?: string } {
  const cfg = spec.config;

  switch (spec.type) {
    case 'exact_match': {
      const field = String(cfg.field ?? 'value');
      const expected = cfg.value;
      const actual =
        field === 'framework'
          ? ctx.profile.frameworks.includes(String(expected))
          : (ctx.artifact as Record<string, unknown> | undefined)?.[field] === expected;
      if (!actual) {
        return { pass: false, reason: `expected ${field}=${String(expected)}` };
      }
      return { pass: true };
    }
    case 'regex': {
      const pattern = String(cfg.pattern ?? '');
      const flags = String(cfg.flags ?? '');
      const haystack = ctx.output ?? JSON.stringify(ctx.profile);
      if (!new RegExp(pattern, flags).test(haystack)) {
        return { pass: false, reason: `pattern /${pattern}/${flags} not matched` };
      }
      return { pass: true };
    }
    case 'json_schema': {
      const pathKey = String(cfg.path ?? '');
      let value: unknown;
      if (pathKey === 'frameworks') value = ctx.profile.frameworks;
      else if (pathKey === 'coreModules') value = ctx.profile.coreModules;
      else if (pathKey === 'description') value = ctx.profile.description;
      else value = (ctx.artifact as Record<string, unknown> | undefined)?.[pathKey];

      if (cfg.minItems !== undefined) {
        if (!Array.isArray(value) || value.length < Number(cfg.minItems)) {
          return { pass: false, reason: `${pathKey} minItems not satisfied` };
        }
      }
      if (cfg.minLength !== undefined) {
        if (typeof value !== 'string' || value.length < Number(cfg.minLength)) {
          return { pass: false, reason: `${pathKey} minLength not satisfied` };
        }
      }
      return { pass: true };
    }
    case 'http_status': {
      if (ctx.httpStatus !== Number(cfg.status)) {
        return { pass: false, reason: `HTTP status ${ctx.httpStatus} !== ${cfg.status}` };
      }
      return { pass: true };
    }
    case 'trace_steps':
    case 'elpis_assert': {
      const elpisSpec: AssertSpec = {};
      if (Array.isArray(cfg.stepsContain)) {
        elpisSpec.stepsContain = cfg.stepsContain.map(String);
      }
      if (cfg.outputNotEmpty === true) elpisSpec.outputNotEmpty = true;
      if (Array.isArray(cfg.outputContainsAny)) {
        elpisSpec.outputContainsAny = cfg.outputContainsAny.map(String);
      }
      const result = runAssertions(
        { output: ctx.output ?? '', steps: ctx.steps ?? [] },
        elpisSpec,
      );
      return result;
    }
    case 'dependency': {
      const dep = String(cfg.name ?? '');
      if (!ctx.profile.dependencies.includes(dep)) {
        return { pass: false, reason: `dependency ${dep} not found` };
      }
      return { pass: true };
    }
    default:
      return { pass: false, reason: `unsupported assertion type: ${spec.type}` };
  }
}

export function aggregateMetrics(caseResults: CaseResult[]): MetricResult[] {
  const byDim = new Map<string, { sum: number; n: number; conf: number[] }>();
  for (const cr of caseResults) {
    for (const m of cr.metrics) {
      const cur = byDim.get(m.dimension) ?? { sum: 0, n: 0, conf: [] };
      if (m.score !== null) {
        cur.sum += m.score;
        cur.n += 1;
      }
      cur.conf.push(m.confidence);
      byDim.set(m.dimension, cur);
    }
  }
  return [...byDim.entries()].map(([dimension, v]) => ({
    dimension,
    score: v.n ? v.sum / v.n : null,
    sampleCount: v.n,
    confidence: v.conf.length ? v.conf.reduce((a, b) => a + b, 0) / v.conf.length : 0,
    status: v.n >= 1 ? 'ok' : 'insufficient_data',
  }));
}