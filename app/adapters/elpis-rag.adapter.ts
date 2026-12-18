import { assertSafeHttpUrl } from '../runtime/security';

export interface RagChatResponse {
  answer: string;
  sources: Array<{
    chunkId?: string;
    documentId?: string;
    documentName?: string;
    content: string;
    score?: number;
    citation?: number;
  }>;
  traceId?: string;
  usage?: { promptTokens?: number; completionTokens?: number; totalTokens?: number };
  timings?: { retrievalMs?: number; generationMs?: number; totalMs?: number };
}

export interface RagRetrieveHit {
  chunkId?: string;
  documentId?: string;
  content: string;
  score?: number;
}

export interface RagTarget {
  baseUrl: string;
  knowledgeBaseId: string;
  apiKey: string;
  topK?: number;
  scoreThreshold?: number;
}

export class ElpisRagAdapter {
  constructor(
    private readonly target: RagTarget,
    private readonly options: { allowPrivate?: boolean } = {},
  ) {
    this.target = {
      ...target,
      baseUrl: assertSafeHttpUrl(target.baseUrl, { allowPrivate: options.allowPrivate ?? true }),
    };
  }

  async health(): Promise<boolean> {
    const res = await this.request<{ status?: string }>('GET', '/health');
    return res?.status === 'ok';
  }

  /** Display name of the target knowledge base; undefined when the service cannot tell. */
  async knowledgeBaseName(timeoutMs = 5000): Promise<string | undefined> {
    try {
      const res = await this.request<{ data?: { name?: string } }>(
        'GET',
        `/knowledge-bases/${this.target.knowledgeBaseId}`,
        undefined,
        AbortSignal.timeout(timeoutMs),
      );
      return res.data?.name || undefined;
    } catch {
      return undefined;
    }
  }

  async chat(question: string, opts?: { topK?: number }): Promise<RagChatResponse> {
    const kb = this.target.knowledgeBaseId;
    const data = await this.request<{
      data?: RagChatResponse;
      answer?: string;
    }>('POST', `/knowledge-bases/${kb}/chat`, {
      question,
      topK: opts?.topK ?? this.target.topK ?? 5,
      includeSources: true,
      debug: false,
    });
    if (data && 'data' in data && data.data) {
      return data.data;
    }
    return data as unknown as RagChatResponse;
  }

  async retrieve(query: string, opts?: { topK?: number }): Promise<RagRetrieveHit[]> {
    const kb = this.target.knowledgeBaseId;
    const data = await this.request<{ data?: { hits?: RagRetrieveHit[] }; hits?: RagRetrieveHit[] }>(
      'POST',
      `/knowledge-bases/${kb}/retrieve`,
      {
        query,
        topK: opts?.topK ?? this.target.topK ?? 5,
        scoreThreshold: this.target.scoreThreshold,
      },
    );
    const payload = (data as { data?: { hits?: RagRetrieveHit[] } }).data ?? data;
    return payload.hits ?? [];
  }

  private async request<T>(method: string, path: string, body?: unknown, signal?: AbortSignal): Promise<T> {
    const url = `${this.target.baseUrl.replace(/\/$/, '')}/api/v1${path}`;
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-API-Key': this.target.apiKey,
    };
    const res = await fetch(url, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal,
    });
    const text = await res.text();
    let json: unknown;
    try {
      json = JSON.parse(text);
    } catch {
      throw new Error(`elpis-rag ${method} ${path}: HTTP ${res.status} — ${text.slice(0, 200)}`);
    }
    const wrapped = json as { success?: boolean; message?: string; data?: unknown };
    if (!res.ok || wrapped.success === false) {
      const msg =
        typeof wrapped.message === 'string'
          ? wrapped.message
          : `HTTP ${res.status}`;
      throw new Error(`elpis-rag ${method} ${path}: ${msg}`);
    }
    return json as T;
  }
}