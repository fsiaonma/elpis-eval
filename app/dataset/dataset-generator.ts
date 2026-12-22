import { randomUUID } from 'crypto';
import type { AssertionSpec, EvaluationCase, EvaluationMode, ProjectProfile } from '../domain/types';
import { buildStructuralSmokeCases } from './rag-quality-cases';

export function generateCasesFromProfile(projectId: string, profile: ProjectProfile, modes: EvaluationMode[]): EvaluationCase[] {
  const cases: EvaluationCase[] = [];

  if (modes.includes('artifact')) {
    cases.push(...buildStructuralSmokeCases(projectId, profile.frameworks));
    if (profile.coreModules.length) {
      cases.push(makeCase(
        projectId,
        'artifact',
        { task: 'core_modules_coverage' },
        { type: 'json_schema', config: { path: 'coreModules', minItems: 1 } },
        false,
        0.9,
        'structural',
      ));
    }
  }

  // RAG quality questions are not generated here: they come from the knowledge base's
  // question bank when a run starts.

  if (modes.includes('task') && profile.agents.length) {
    cases.push(makeCase(projectId, 'task', {
      task: `Invoke agent "${profile.agents[0]}" with a smoke input`,
      expectedAgent: profile.agents[0],
    }, {
      type: 'trace_steps',
      config: { stepsContain: [profile.agents[0]!] },
    }, true, 0.5, 'task'));
  }

  if (modes.includes('research')) {
    cases.push(makeCase(projectId, 'research', {
      researchQuery: 'Summarize stated product purpose from README',
    }, {
      type: 'json_schema',
      config: { path: 'description', minLength: 10 },
    }, true, 0.55));
  }

  return cases;
}

function makeCase(
  projectId: string,
  evaluationType: EvaluationMode,
  input: Record<string, unknown>,
  assertion: AssertionSpec,
  aiGenerated: boolean,
  confidence: number,
  execution: string = 'structural',
): EvaluationCase {
  return {
    id: randomUUID(),
    projectId,
    evaluationType,
    input,
    tags: execution === 'structural' ? ['structural', 'auto-generated'] : ['auto-generated'],
    metadata: { execution },
    assertions: [assertion],
    provenance: {
      aiGenerated,
      sourceEvidence: [],
      confidence,
      reviewStatus: aiGenerated ? 'pending_review' : 'approved',
    },
  };
}