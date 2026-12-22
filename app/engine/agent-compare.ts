import {
  AgentError,
  type AgentComparison,
  type AgentReport,
  type AgentResult,
  type AgentRun,
  type Change,
  type Verdict,
} from '../domain/agent-eval';

const CHANGE_ORDER: Change[] = ['regression', 'fixed', 'still_failed', 'still_passed', 'incomparable'];

export function compareAgent(base: AgentReport, candidate: AgentReport): AgentComparison {
  assertComplete(base);
  assertComplete(candidate);
  if (base.projectId !== candidate.projectId) throw new AgentError('PROJECT');
  if (base.suite !== candidate.suite) throw new AgentError('SUITE');
  if (base.snapshot !== candidate.snapshot || base.scorer !== candidate.scorer) throw new AgentError('SNAPSHOT');

  const candidateById = indexCases(candidate.cases);
  if (base.cases.length !== candidate.cases.length || base.cases.some((item) => !candidateById.has(item.caseId))) {
    throw new AgentError('INCOMPLETE');
  }

  const cases = base.cases.map((item) => {
    const other = candidateById.get(item.caseId)!;
    return { caseId: item.caseId, change: classify(item.status, other.status), base: item, candidate: other };
  }).sort((left, right) => {
    const rank = CHANGE_ORDER.indexOf(left.change) - CHANGE_ORDER.indexOf(right.change);
    return rank !== 0 ? rank : left.caseId < right.caseId ? -1 : left.caseId > right.caseId ? 1 : 0;
  });

  const commonCases = cases.filter((item) => isValid(item.base.status) && isValid(item.candidate.status));
  const valid = commonCases.length;
  const basePassed = commonCases.filter((item) => item.base.status === 'passed').length;
  const candidatePassed = commonCases.filter((item) => item.candidate.status === 'passed').length;
  const baseRate = valid === 0 ? null : basePassed / valid;
  const candidateRate = valid === 0 ? null : candidatePassed / valid;

  return {
    base: runOf(base),
    candidate: runOf(candidate),
    common: {
      valid,
      basePassed,
      candidatePassed,
      baseRate,
      candidateRate,
      deltaPp: baseRate === null || candidateRate === null ? null : (candidateRate - baseRate) * 100,
    },
    counts: {
      regression: cases.filter((item) => item.change === 'regression').length,
      fixed: cases.filter((item) => item.change === 'fixed').length,
      still_failed: cases.filter((item) => item.change === 'still_failed').length,
      still_passed: cases.filter((item) => item.change === 'still_passed').length,
      incomparable: cases.filter((item) => item.change === 'incomparable').length,
    },
    cases,
  };
}

function assertComplete(report: AgentReport): void {
  if (report.status !== 'completed' || !Array.isArray(report.cases) || report.cases.length === 0) {
    throw new AgentError('INCOMPLETE');
  }
  if (!report.projectId || !report.suite || !report.snapshot || !report.scorer) {
    throw new AgentError('INCOMPLETE');
  }
  const ids = new Set(report.cases.map((item) => item.caseId));
  if (ids.size !== report.cases.length) throw new AgentError('INCOMPLETE');
}

function indexCases(cases: AgentResult[]): Map<string, AgentResult> {
  return new Map(cases.map((item) => [item.caseId, item]));
}

function isValid(status: Verdict): boolean {
  return status === 'passed' || status === 'failed';
}

function classify(base: Verdict, candidate: Verdict): Change {
  if (!isValid(base) || !isValid(candidate)) return 'incomparable';
  if (base === 'passed' && candidate === 'failed') return 'regression';
  if (base === 'failed' && candidate === 'passed') return 'fixed';
  if (base === 'failed' && candidate === 'failed') return 'still_failed';
  return 'still_passed';
}

function runOf(report: AgentReport): AgentRun {
  const { cases: _cases, ...run } = report;
  return run;
}
