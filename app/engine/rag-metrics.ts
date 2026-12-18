export interface RagMetricInput {
  question: string;
  answer: string;
  retrievedTexts: string[];
  referenceContexts: string[];
  expectedAnswer?: string;
  expectedPatterns?: string[];
}

export interface RagMetricScores {
  contextRecall: number;
  contextPrecision: number;
  answerKeywordHit: number;
  /** 0–1 from LLM judge; null if not run. */
  faithfulness: number | null;
  answerCorrectness: number | null;
}

/** Deterministic: fraction of reference snippets found in union of retrieved chunks. */
export function contextRecall(input: RagMetricInput): number {
  const refs = input.referenceContexts.filter((r) => r.trim().length > 0);
  if (refs.length === 0) return 1;
  const blob = input.retrievedTexts.join('\n');
  let hit = 0;
  for (const ref of refs) {
    if (blob.includes(ref) || normalize(blob).includes(normalize(ref))) {
      hit += 1;
    }
  }
  return hit / refs.length;
}

/**
 * Deterministic: how high the first chunk containing a reference ranks — 1 for the top
 * result, 1/2 for the second, 0 if none. A question has one evidence sentence, so the
 * share of relevant chunks would cap near 1/topK even for a perfect retriever.
 */
export function contextPrecision(input: RagMetricInput): number {
  const refs = input.referenceContexts;
  const chunks = input.retrievedTexts;
  if (chunks.length === 0) return refs.length === 0 ? 1 : 0;
  if (refs.length === 0) return 0;
  const rank = chunks.findIndex((chunk) => {
    const n = normalize(chunk);
    return refs.some((r) => n.includes(normalize(r)) || normalize(r).includes(n));
  });
  return rank < 0 ? 0 : 1 / (rank + 1);
}

export function answerKeywordHit(input: RagMetricInput): number {
  // The full expected answer is only a fallback: a correct answer rarely repeats it verbatim.
  const keywords = (input.expectedPatterns ?? []).filter(Boolean);
  const patterns = keywords.length ? keywords : input.expectedAnswer ? [input.expectedAnswer] : [];
  if (patterns.length === 0) return 1;
  const ans = normalize(input.answer);
  const hits = patterns.filter((p) => ans.includes(normalize(p)));
  return hits.length / patterns.length;
}

export function aggregateRagQuality(scores: RagMetricScores): number {
  const parts: number[] = [
    scores.contextRecall,
    scores.contextPrecision,
    scores.answerKeywordHit,
  ];
  if (scores.faithfulness !== null) parts.push(scores.faithfulness);
  if (scores.answerCorrectness !== null) parts.push(scores.answerCorrectness);
  return parts.reduce((a, b) => a + b, 0) / parts.length;
}

/** Whitespace- and case-insensitive form used for all text matching. */
export function normalize(s: string): string {
  return s.replace(/\s+/g, '').toLowerCase();
}