import { z } from 'zod';

const JudgeOutputSchema = z.object({
  score: z.number().min(0).max(1),
  reason: z.string(),
  dimension: z.enum(['faithfulness', 'answer_correctness', 'answer_relevance']),
  confidence: z.number().min(0).max(1),
  status: z.enum(['ok', 'invalid']),
});

export type JudgeOutput = z.infer<typeof JudgeOutputSchema>;

export interface LlmJudgeConfig {
  mockMode: boolean;
  provider?: {
    baseURL: string;
    apiKey: string;
    model: string;
  };
}

export async function runLlmJudge(
  config: LlmJudgeConfig,
  params: {
    dimension: 'faithfulness' | 'answer_correctness' | 'answer_relevance';
    question: string;
    answer: string;
    context: string;
    expectedAnswer?: string;
  },
): Promise<JudgeOutput> {
  const system = `You are an evaluation judge. Output ONLY valid JSON matching:
{"score":0-1,"reason":"...","dimension":"...","confidence":0-1,"status":"ok"}
Score rubric:
- faithfulness: answer claims supported solely by provided context; penalize hallucination.
- answer_correctness: answer matches expected meaning (expected answer provided).
- answer_relevance: answer addresses the question.
Do not invent facts. If context empty and answer asserts facts, score low on faithfulness.`;

  const user = JSON.stringify({
    dimension: params.dimension,
    question: params.question,
    context: params.context.slice(0, 12_000),
    answer: params.answer.slice(0, 8_000),
    expectedAnswer: params.expectedAnswer,
  });

  let raw: string;
  if (config.mockMode || !config.provider?.apiKey) {
    raw = JSON.stringify({
      score: 0.75,
      reason: 'Mock judge: configure QWEN_API_KEY and disable EVAL_MOCK for real semantic scoring.',
      dimension: params.dimension,
      confidence: 0.3,
      status: 'ok',
    });
  } else {
    raw = await chatCompletion(config.provider, system, user);
  }

  return parseJudgeWithRetry(raw, params.dimension, 2);
}

/** One JSON-mode chat completion against an OpenAI-compatible endpoint. */
export async function chatCompletion(
  provider: { baseURL: string; apiKey: string; model: string },
  system: string,
  user: string,
): Promise<string> {
  const url = `${provider.baseURL.replace(/\/$/, '')}/chat/completions`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${provider.apiKey}`,
    },
    body: JSON.stringify({
      model: provider.model,
      temperature: 0,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
      response_format: { type: 'json_object' },
    }),
  });
  const body = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
    error?: { message?: string };
  };
  if (!res.ok) {
    throw new Error(body.error?.message ?? `LLM judge HTTP ${res.status}`);
  }
  const content = body.choices?.[0]?.message?.content;
  if (!content) {
    throw new Error('LLM judge returned empty content');
  }
  return content;
}

function parseJudgeWithRetry(
  raw: string,
  dimension: JudgeOutput['dimension'],
  retriesLeft: number,
): JudgeOutput {
  try {
    const parsed = JudgeOutputSchema.parse(JSON.parse(extractJson(raw)));
    if (parsed.status !== 'ok') {
      throw new Error(parsed.reason || 'invalid judge status');
    }
    return parsed;
  } catch (error) {
    if (retriesLeft <= 0) {
      return {
        score: 0,
        reason: `Judge parse failed: ${error instanceof Error ? error.message : String(error)}`,
        dimension,
        confidence: 0,
        status: 'invalid',
      };
    }
    return parseJudgeWithRetry(raw, dimension, retriesLeft - 1);
  }
}

function extractJson(text: string): string {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start >= 0 && end > start) {
    return text.slice(start, end + 1);
  }
  return text;
}

export function resolveJudgeConfig(ai: unknown, mockMode: boolean): LlmJudgeConfig {
  const cfg = (ai ?? {}) as {
    llm?: {
      default?: string;
      models?: Record<string, { baseURL?: string; apiKey?: string; model?: string; provider?: string }>;
    };
  };
  const key = cfg.llm?.default ?? 'qwen';
  const model = cfg.llm?.models?.[key];
  if (mockMode || !model?.apiKey) {
    return { mockMode: true };
  }
  return {
    mockMode: false,
    provider: {
      baseURL: model.baseURL ?? 'https://dashscope.aliyuncs.com/compatible-mode/v1',
      apiKey: model.apiKey,
      model: model.model ?? 'qwen-plus',
    },
  };
}