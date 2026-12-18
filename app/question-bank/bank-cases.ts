import type { EvaluationCase } from '../domain/types';
import type { BankQuestion } from './types';

/** Turn the enabled questions of a bank into live RAG cases for one run. */
export function buildBankCases(projectId: string, questions: BankQuestion[]): EvaluationCase[] {
  return questions
    .filter((q) => q.enabled)
    .map((q) => ({
      // The question id doubles as the case id, so a failure points back at the bank entry.
      id: q.id,
      projectId,
      evaluationType: 'dataset' as const,
      input: { question: q.question },
      expectedOutput: q.expectedAnswer,
      referenceData: {
        referenceContexts: [q.evidence],
        expectedPatterns: q.keywords,
      },
      tags: ['live-rag', 'question-bank'],
      metadata: {
        execution: 'live_rag',
        passThreshold: 0.65,
        reviewed: q.reviewed,
        origin: q.origin,
      },
      provenance: {
        aiGenerated: q.origin === 'generated',
        sourceEvidence: [],
        confidence: q.reviewed ? 0.95 : 0.8,
        reviewStatus: q.reviewed ? ('approved' as const) : ('auto' as const),
      },
    }));
}
