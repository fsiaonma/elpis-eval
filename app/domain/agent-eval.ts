import { z } from 'zod';

// Shared by browser preflight and the server. No Node or runtime dependencies here.
export const LIMITS = { bytes: 65536, cases: 100, steps: 100, depth: 4, output: 8192 };
export const SCORER = 'elpis-2.2.0/v1';
const text = (max: number) => z.string().min(1).max(max).refine(s => s.trim() === s);
const id = z.string().regex(/^[a-zA-Z0-9_.:-]{1,80}$/);
const names = z.array(id).min(1).max(16);
const rules = z.object({
  stepsCalled: names.optional(),
  stepsSucceeded: names.optional(),
  outputNotEmpty: z.literal(true).optional(),
  outputContainsAny: z.array(text(128)).min(1).max(16).optional(),
}).strict().refine(v => Object.values(v).some(Boolean));
const action = z.object({
  type: z.enum(['tool', 'skill']),
  name: id,
  error: z.object({ code: z.enum([
    'TOOL_ERROR', 'SKILL_ERROR', 'TOOL_NOT_FOUND', 'SKILL_NOT_FOUND', 'UNKNOWN_ACTION',
    'GUARDRAIL_BLOCKED', 'INVALID_ACTION',
  ]) }).strict().optional(),
}).strict();
const plan = z.object({ type: z.literal('plan'), name: id.optional() }).strict();
export type AgentStep = z.infer<typeof action> | z.infer<typeof plan> |
  { type: 'delegation'; steps: AgentStep[] };

function steps(depth: number): z.ZodType<AgentStep[]> {
  const leaf = z.union([action, plan]);
  const step = depth === LIMITS.depth ? leaf : z.union([
    leaf, z.object({ type: z.literal('delegation'), steps: steps(depth + 1) }).strict(),
  ]);
  return z.array(step).max(LIMITS.steps);
}

function countSteps(items: AgentStep[]): number {
  return items.reduce((n, item) => n + 1 + (item.type === 'delegation' ? countSteps(item.steps) : 0), 0);
}

export const batchSchema = z.object({
  schemaVersion: z.literal(1),
  suite: text(80),
  synthetic: z.literal(true).optional(),
  variant: z.object({
    label: text(80), model: text(80).optional(), promptVersion: text(80).optional(), agentVersion: text(80).optional(),
  }).strict(),
  cases: z.array(z.object({ caseId: id, input: text(2048), assert: rules }).strict()).min(1).max(LIMITS.cases),
  observations: z.array(z.object({
    caseId: id, output: z.string().max(LIMITS.output).optional(),
    steps: steps(1).refine(items => countSteps(items) <= LIMITS.steps).optional(),
  }).strict()).max(LIMITS.cases),
}).strict().superRefine(({ cases, observations }, ctx) => {
  const ids = new Set<string>();
  const seen = new Set<string>();
  cases.forEach(({ caseId }, i) => {
    if (ids.has(caseId)) ctx.addIssue({ code: 'custom', path: ['cases', i, 'caseId'], message: 'duplicate' });
    ids.add(caseId);
  });
  observations.forEach(({ caseId }, i) => {
    if (!ids.has(caseId) || seen.has(caseId)) {
      ctx.addIssue({ code: 'custom', path: ['observations', i, 'caseId'], message: ids.has(caseId) ? 'duplicate' : 'unknown' });
    }
    seen.add(caseId);
  });
});

export const projectSchema = z.union([
  z.object({ projectName: text(80) }).strict(), z.object({ projectId: z.string().uuid() }).strict(),
]);
export type AgentBatch = z.infer<typeof batchSchema>;
export type AgentRule = keyof AgentBatch['cases'][number]['assert'];
export type Verdict = 'passed' | 'failed' | 'insufficient_data';
export interface RuleResult {
  rule: AgentRule;
  expected: true | string[];
  status: Verdict;
  reason?: 'missing_record' | 'missing_output' | 'missing_steps' | 'not_called' | 'not_succeeded' | 'empty' | 'no_match';
  evidence: { path: string; type: 'tool' | 'skill'; name: string; errorCode?: string }[];
}
export interface AgentResult {
  caseId: string;
  status: Verdict;
  rules: RuleResult[];
  outputLength?: number;
}
export interface Score {
  total: number;
  passed: number;
  failed: number;
  insufficient: number;
  valid: number;
  passRate: number | null;
  coverage: number;
}
export interface AgentProject { projectId: string; projectName: string }
export interface AgentRun extends AgentProject {
  kind: 'agent';
  schemaVersion: 1;
  status: 'completed';
  runId: string;
  createdAt: string;
  suite: string;
  synthetic: boolean;
  variant: AgentBatch['variant'];
  snapshot: string;
  scorer: string;
  summary: Score;
}
export interface AgentEvaluation { summary: Score; cases: AgentResult[] }
export interface AgentReport extends AgentRun { cases: AgentResult[] }
export type Change = 'regression' | 'fixed' | 'still_failed' | 'still_passed' | 'incomparable';
export interface AgentComparison {
  base: AgentRun;
  candidate: AgentRun;
  common: { valid: number; basePassed: number; candidatePassed: number; baseRate: number | null;
    candidateRate: number | null; deltaPp: number | null };
  counts: Record<Change, number>;
  cases: { caseId: string; change: Change; base: AgentResult; candidate: AgentResult }[];
}
export class AgentError extends Error {
  constructor(public readonly code: 'INVALID' | 'TOO_LARGE' | 'NOT_FOUND' | 'PROJECT' | 'SUITE' |
    'SNAPSHOT' | 'INCOMPLETE' | 'ENGINE' | 'STORAGE', path = 'batch', reason = '') {
    super([code, path, reason].filter(Boolean).join(':'));
  }
}
