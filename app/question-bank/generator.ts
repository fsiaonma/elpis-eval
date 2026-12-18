import { chatCompletion } from '../engine/llm-judge';
import { normalize } from '../engine/rag-metrics';

export interface LlmProvider {
  baseURL: string;
  apiKey: string;
  model: string;
}

export interface SourceChunk {
  documentId: string;
  documentName: string;
  text: string;
}

export interface DraftQuestion {
  question: string;
  expectedAnswer: string;
  evidence: string;
  keywords: string[];
}

const CHUNK_SIZE = 1200;
/** Shorter chunks (headings, page footers) rarely hold a fact worth asking about. */
const MIN_CHUNK_CHARS = 80;
const MAX_QUESTIONS_PER_CHUNK = 3;

/** Split on blank lines, packing paragraphs into chunks of up to `size` characters. */
export function splitIntoChunks(text: string, size = CHUNK_SIZE): string[] {
  const chunks: string[] = [];
  let current = '';
  const flush = () => {
    if (current.trim()) chunks.push(current.trim());
    current = '';
  };
  for (const paragraph of text.split(/\n\s*\n/)) {
    let rest = paragraph.trim();
    if (!rest) continue;
    if (current && current.length + rest.length + 2 > size) flush();
    // A single paragraph longer than a chunk is cut at the size limit.
    while (rest.length > size) {
      flush();
      chunks.push(rest.slice(0, size));
      rest = rest.slice(size);
    }
    current = current ? `${current}\n\n${rest}` : rest;
  }
  flush();
  return chunks;
}

/**
 * Spread `count` questions over the chunks: evenly spaced chunks with one question each
 * when there are enough chunks, otherwise several questions per chunk.
 */
export function planGeneration(
  chunks: SourceChunk[],
  count: number,
): Array<{ chunk: SourceChunk; questions: number }> {
  const usable = chunks.filter((c) => c.text.length >= MIN_CHUNK_CHARS);
  if (usable.length === 0 || count <= 0) return [];
  if (usable.length >= count) {
    const step = usable.length / count;
    return Array.from({ length: count }, (_, i) => ({ chunk: usable[Math.floor(i * step)]!, questions: 1 }));
  }
  const per = Math.min(MAX_QUESTIONS_PER_CHUNK, Math.ceil(count / usable.length));
  const plan: Array<{ chunk: SourceChunk; questions: number }> = [];
  let remaining = count;
  for (const chunk of usable) {
    if (remaining <= 0) break;
    const questions = Math.min(per, remaining);
    plan.push({ chunk, questions });
    remaining -= questions;
  }
  return plan;
}

/** Wording that only makes sense with the source chunk in front of the reader. */
const CONTEXT_DEPENDENT =
  /本文|上文|上述|下述|该文档|该片段|本片段|这段|此段|文中|片段中|根据(以上|上面)|(this|the) (passage|document|text|excerpt|chunk)/i;

/**
 * The only gate when review is optional: keep a question only if its evidence is quoted
 * verbatim from the chunk, at least one keyword sits inside that evidence, and the
 * question stands on its own.
 */
export function checkQuestion(raw: unknown, chunkText: string): DraftQuestion | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const question = typeof r.question === 'string' ? r.question.trim() : '';
  const expectedAnswer = typeof r.answer === 'string' ? r.answer.trim() : '';
  const evidence = typeof r.evidence === 'string' ? r.evidence.trim() : '';
  if (question.length < 5 || !expectedAnswer || evidence.length < 6) return null;
  if (CONTEXT_DEPENDENT.test(question)) return null;

  const evidenceNorm = normalize(evidence);
  if (!normalize(chunkText).includes(evidenceNorm)) return null;

  const keywords = (Array.isArray(r.keywords) ? r.keywords : [])
    .filter((k): k is string => typeof k === 'string')
    .map((k) => k.trim())
    .filter((k) => k && evidenceNorm.includes(normalize(k)))
    .slice(0, 3);
  if (keywords.length === 0) return null;

  return { question, expectedAnswer, evidence, keywords };
}

const SYSTEM_PROMPT = `你是 RAG 评测题库的出题人。根据给出的文档片段出指定数量的问答题，只输出 JSON：
{"questions":[{"question":"…","answer":"…","evidence":"…","keywords":["…"]}]}
要求：
1. 问题脱离片段也要能看懂：写明所问的对象，不要出现“本文”“上述”“该片段”“文中”这类指代。
2. 答案必须能直接从片段得出，并且简短，不超过一句话。
3. evidence 是片段里支撑答案的一句原文，必须逐字摘抄，不得改写、省略或拼接。
4. keywords 给 1 到 3 个正确答案里必然出现的关键词或数字，并且必须逐字出现在 evidence 里。
5. 只问片段里明确写出的事实，不问目录、页码、排版。片段里没有值得问的事实时返回 {"questions":[]}。
6. 使用片段所用的语言。`;

/** Ask the model for questions about one chunk and run each through the quality check. */
export async function generateFromChunk(
  provider: LlmProvider,
  chunk: SourceChunk,
  questions: number,
): Promise<{ accepted: DraftQuestion[]; discarded: number }> {
  const user = `出题数量：${questions}\n文档：${chunk.documentName}\n\n片段：\n"""\n${chunk.text}\n"""`;
  const raw = await chatCompletion(provider, SYSTEM_PROMPT, user);

  let items: unknown[] = [];
  try {
    const parsed = JSON.parse(raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1)) as { questions?: unknown };
    if (Array.isArray(parsed.questions)) items = parsed.questions;
  } catch {
    throw new Error('模型返回的内容不是有效的 JSON');
  }

  const accepted: DraftQuestion[] = [];
  for (const item of items) {
    const checked = checkQuestion(item, chunk.text);
    if (checked) accepted.push(checked);
  }
  return { accepted, discarded: items.length - accepted.length };
}
