import { randomUUID } from 'crypto';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@fsiaonma/elpis/nest';
import { resolveJudgeConfig } from '../../engine/llm-judge';
import { normalize } from '../../engine/rag-metrics';
import {
  generateFromChunk,
  planGeneration,
  splitIntoChunks,
  type LlmProvider,
  type SourceChunk,
} from '../../question-bank/generator';
import { fileExtension, parseDocument, SUPPORTED_EXTENSIONS } from '../../question-bank/parse-document';
import { QuestionBankStore } from '../../question-bank/question-bank.store';
import type { BankDocument, BankQuestion, QuestionBank } from '../../question-bank/types';
import { RepoError } from '../../repo/errors';
import { KnowledgeBaseStore } from '../../rag-eval/knowledge-base.store';

export const MAX_UPLOAD_BYTES = 20 * 1024 * 1024;
const MAX_GENERATE_COUNT = 50;
/** Model calls in flight at once while generating. */
const GENERATION_CONCURRENCY = 3;

export interface QuestionInput {
  question?: string;
  expectedAnswer?: string;
  evidence?: string;
  keywords?: string[];
  enabled?: boolean;
  reviewed?: boolean;
}

@Injectable()
export class QuestionBankService {
  /** Knowledge bases with a generation running in this process. */
  private readonly generating = new Set<string>();

  constructor(
    private readonly kbStore: KnowledgeBaseStore,
    private readonly bankStore: QuestionBankStore,
    private readonly configService: ConfigService,
  ) {}

  /** Each knowledge base card owns one bank, stored under the card's id. */
  private async requireKb(kbId: string): Promise<void> {
    if (!(await this.kbStore.get(kbId))) {
      throw new RepoError('NOT_FOUND', '知识库不存在。');
    }
  }

  private provider(): LlmProvider | null {
    const mock = Boolean((this.configService.get('eval') as { mockMode?: boolean } | undefined)?.mockMode);
    return resolveJudgeConfig(this.configService.get('ai'), mock).provider ?? null;
  }

  async getBank(kbId: string): Promise<QuestionBank & { llmReady: boolean }> {
    await this.requireKb(kbId);
    let bank = await this.bankStore.get(kbId);
    // A "running" state nobody is driving was left behind by a restart.
    if (bank.generation?.status === 'running' && !this.generating.has(kbId)) {
      bank = await this.bankStore.update(kbId, (b) => {
        if (b.generation?.status === 'running') {
          b.generation.status = 'failed';
          b.generation.error = '服务重启，生成被中断。';
          b.generation.endedAt = new Date().toISOString();
        }
      });
    }
    return { ...bank, llmReady: this.provider() !== null };
  }

  async addDocument(kbId: string, file: { buffer: Buffer; originalname: string; size: number }) {
    await this.requireKb(kbId);
    const name = decodeUploadName(file.originalname);
    const ext = fileExtension(name);
    if (!SUPPORTED_EXTENSIONS.includes(ext)) {
      throw new RepoError('INVALID_INPUT', `不支持的文件类型 ${ext || name}，请上传 PDF、Markdown 或纯文本。`);
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      throw new RepoError('INVALID_INPUT', '文件超过 20 MB 上限。');
    }

    let text: string;
    try {
      text = await parseDocument(file.buffer, ext);
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      throw new RepoError('INVALID_INPUT', `文件解析失败：${reason}`);
    }
    if (!text.trim()) {
      throw new RepoError('INVALID_INPUT', '没有从文件里提取到文字（扫描件 PDF 暂不支持）。');
    }

    const existing = (await this.bankStore.get(kbId)).documents.find((d) => d.name === name);
    const doc: BankDocument = {
      id: existing?.id ?? `doc-${randomUUID().slice(0, 8)}`,
      name,
      chars: text.length,
      uploadedAt: new Date().toISOString(),
    };
    await this.bankStore.saveDocumentText(kbId, doc.id, text);
    // Uploading a file with the same name replaces the earlier copy.
    await this.bankStore.update(kbId, (bank) => {
      bank.documents = [...bank.documents.filter((d) => d.id !== doc.id), doc];
    });
    return doc;
  }

  async removeDocument(kbId: string, documentId: string): Promise<void> {
    await this.requireKb(kbId);
    await this.bankStore.update(kbId, (bank) => {
      bank.documents = bank.documents.filter((d) => d.id !== documentId);
    });
    await this.bankStore.deleteDocumentText(kbId, documentId);
  }

  async startGeneration(kbId: string, body: { count?: number; documentIds?: string[] }) {
    await this.requireKb(kbId);
    const provider = this.provider();
    if (!provider) {
      throw new RepoError('INVALID_INPUT', '没有可用的模型：请在配置里填写模型 API Key，并关闭模拟模式。');
    }
    if (this.generating.has(kbId)) {
      throw new RepoError('INVALID_INPUT', '题目正在生成中，请等这一轮结束。');
    }
    const count = Math.min(MAX_GENERATE_COUNT, Math.max(1, Math.floor(Number(body.count) || 10)));

    const bank = await this.bankStore.get(kbId);
    const docs = body.documentIds?.length
      ? bank.documents.filter((d) => body.documentIds!.includes(d.id))
      : bank.documents;
    if (docs.length === 0) {
      throw new RepoError('INVALID_INPUT', '请先上传文档。');
    }

    const chunks: SourceChunk[] = [];
    for (const doc of docs) {
      const text = await this.bankStore.readDocumentText(kbId, doc.id);
      for (const part of splitIntoChunks(text)) {
        chunks.push({ documentId: doc.id, documentName: doc.name, text: part });
      }
    }
    const plan = planGeneration(chunks, count);
    if (plan.length === 0) {
      throw new RepoError('INVALID_INPUT', '文档内容太少，无法出题。');
    }

    this.generating.add(kbId);
    await this.bankStore.update(kbId, (b) => {
      b.generation = {
        status: 'running',
        total: plan.length,
        done: 0,
        added: 0,
        discarded: 0,
        startedAt: new Date().toISOString(),
      };
    });
    // Runs in the background; the page polls the bank for progress.
    void this.runGeneration(kbId, provider, plan, count).finally(() => this.generating.delete(kbId));
    return { total: plan.length };
  }

  private async runGeneration(
    kbId: string,
    provider: LlmProvider,
    plan: Array<{ chunk: SourceChunk; questions: number }>,
    count: number,
  ): Promise<void> {
    let failedCalls = 0;
    let lastError = '';
    const queue = [...plan];

    const worker = async () => {
      for (let task = queue.shift(); task; task = queue.shift()) {
        let accepted: Awaited<ReturnType<typeof generateFromChunk>>['accepted'] = [];
        let discarded = 0;
        try {
          ({ accepted, discarded } = await generateFromChunk(provider, task.chunk, task.questions));
        } catch (error) {
          failedCalls += 1;
          lastError = error instanceof Error ? error.message : String(error);
        }
        const { chunk } = task;
        await this.bankStore.update(kbId, (bank) => {
          const gen = bank.generation!;
          const seen = new Set(bank.questions.map((q) => normalize(q.question)));
          for (const draft of accepted) {
            const key = normalize(draft.question);
            if (seen.has(key) || gen.added >= count) {
              discarded += 1;
              continue;
            }
            seen.add(key);
            gen.added += 1;
            bank.questions.push({
              id: randomUUID(),
              ...draft,
              documentId: chunk.documentId,
              documentName: chunk.documentName,
              origin: 'generated',
              reviewed: false,
              enabled: true,
              createdAt: new Date().toISOString(),
            });
          }
          gen.done += 1;
          gen.discarded += discarded;
        });
      }
    };

    await Promise.all(Array.from({ length: Math.min(GENERATION_CONCURRENCY, plan.length) }, worker));

    await this.bankStore.update(kbId, (bank) => {
      const gen = bank.generation!;
      gen.endedAt = new Date().toISOString();
      // Every call failing means the model is unreachable; partial failures still count as done.
      if (failedCalls === plan.length) {
        gen.status = 'failed';
        gen.error = `模型调用失败：${lastError}`;
      } else {
        gen.status = 'done';
        if (failedCalls > 0) gen.error = `${failedCalls} 个片段的模型调用失败：${lastError}`;
      }
    });
  }

  async addQuestion(kbId: string, input: QuestionInput): Promise<BankQuestion> {
    await this.requireKb(kbId);
    const fields = cleanFields(input);
    assertComplete(fields);
    const question: BankQuestion = {
      id: randomUUID(),
      ...fields,
      origin: 'manual',
      reviewed: true,
      enabled: true,
      createdAt: new Date().toISOString(),
    };
    await this.bankStore.update(kbId, (bank) => {
      bank.questions.push(question);
    });
    return question;
  }

  async updateQuestion(kbId: string, questionId: string, input: QuestionInput): Promise<BankQuestion> {
    await this.requireKb(kbId);
    const editsContent = ['question', 'expectedAnswer', 'evidence', 'keywords'].some(
      (key) => input[key as keyof QuestionInput] !== undefined,
    );
    let updated: BankQuestion | undefined;
    let invalid: RepoError | undefined;
    await this.bankStore.update(kbId, (bank) => {
      const current = bank.questions.find((q) => q.id === questionId);
      if (!current) return;
      if (editsContent) {
        const fields = cleanFields({ ...current, ...input });
        try {
          assertComplete(fields);
        } catch (error) {
          invalid = error as RepoError;
          return;
        }
        // Someone editing the content has, by doing so, reviewed it.
        Object.assign(current, fields, { reviewed: true });
      }
      if (typeof input.enabled === 'boolean') current.enabled = input.enabled;
      if (typeof input.reviewed === 'boolean') current.reviewed = input.reviewed;
      updated = current;
    });
    if (invalid) throw invalid;
    if (!updated) throw new RepoError('NOT_FOUND', '题目不存在');
    return updated;
  }

  async removeQuestion(kbId: string, questionId: string): Promise<void> {
    await this.requireKb(kbId);
    await this.bankStore.update(kbId, (bank) => {
      bank.questions = bank.questions.filter((q) => q.id !== questionId);
    });
  }
}

type QuestionFields = Pick<BankQuestion, 'question' | 'expectedAnswer' | 'evidence' | 'keywords'>;

function cleanFields(input: QuestionInput): QuestionFields {
  return {
    question: String(input.question ?? '').trim(),
    expectedAnswer: String(input.expectedAnswer ?? '').trim(),
    evidence: String(input.evidence ?? '').trim(),
    keywords: (Array.isArray(input.keywords) ? input.keywords : [])
      .map((k) => String(k).trim())
      .filter(Boolean),
  };
}

/** Scoring needs all four: the judge uses the answer, retrieval the evidence, matching the keywords. */
function assertComplete(fields: QuestionFields): void {
  if (!fields.question || !fields.expectedAnswer || !fields.evidence || fields.keywords.length === 0) {
    throw new RepoError('INVALID_INPUT', '问题、标准答案、依据原文和至少一个关键词都必须填写。');
  }
}

/**
 * multer decodes multipart file names as latin1, which garbles Chinese names. When every
 * character is single-byte and the bytes form valid UTF-8, decode them back.
 */
function decodeUploadName(name: string): string {
  if (!/[\u0080-\u00ff]/.test(name) || /[^\u0000-\u00ff]/.test(name)) {
    return name;
  }
  const decoded = Buffer.from(name, 'latin1').toString('utf8');
  return decoded.includes('\ufffd') ? name : decoded;
}
