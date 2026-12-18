import { randomUUID } from 'crypto';
import type { EvaluationCase } from '../domain/types';

/** Evidence-backed Q&A aligned with elpis-rag `fixtures/employee-handbook`. */
const HANDBOOK_CASES: Array<{
  question: string;
  expectedAnswer: string;
  referenceContexts: string[];
  expectedPatterns: string[];
}> = [
  {
    question: '公司的年假有多少天？',
    expectedAnswer: '10',
    referenceContexts: ['10 天', '年假'],
    expectedPatterns: ['10'],
  },
  {
    question: '标准工作时间是什么？',
    expectedAnswer: '9:00–18:00',
    referenceContexts: ['9:00', '18:00', '工作时间'],
    expectedPatterns: ['9:00', '18:00'],
  },
  {
    question: '新员工什么时候可以用全部年假？',
    expectedAnswer: '入职满一年',
    referenceContexts: ['入职满一年', '年假'],
    expectedPatterns: ['一年'],
  },
];

export function buildRagQualityCases(projectId: string): EvaluationCase[] {
  return HANDBOOK_CASES.map((c) => ({
    id: randomUUID(),
    projectId,
    evaluationType: 'dataset',
    input: { question: c.question },
    expectedOutput: c.expectedAnswer,
    referenceData: {
      referenceContexts: c.referenceContexts,
      expectedPatterns: c.expectedPatterns,
    },
    tags: ['live-rag', 'handbook-fixture', 'approved'],
    metadata: {
      execution: 'live_rag',
      passThreshold: 0.65,
      datasetId: 'handbook-v1',
      evidenceSource: 'elpis-rag/fixtures/employee-handbook/employee-handbook.md',
    },
    provenance: {
      aiGenerated: false,
      sourceEvidence: [
        {
          filePath: 'fixtures/employee-handbook/employee-handbook.md',
          sourceType: 'documentation',
          confidence: 1,
        },
      ],
      confidence: 0.95,
      reviewStatus: 'approved',
    },
  }));
}

export function buildStructuralSmokeCases(projectId: string, frameworks: string[]): EvaluationCase[] {
  const cases: EvaluationCase[] = [];
  if (frameworks.includes('Elpis Framework')) {
    cases.push({
      id: randomUUID(),
      projectId,
      evaluationType: 'artifact',
      input: { task: 'verify_elpis' },
      tags: ['structural'],
      metadata: { execution: 'structural' },
      assertions: [{ type: 'exact_match', config: { field: 'framework', value: 'Elpis Framework' } }],
      provenance: {
        aiGenerated: false,
        sourceEvidence: [],
        confidence: 1,
        reviewStatus: 'approved',
      },
    });
  }
  return cases;
}