import { randomUUID } from 'crypto';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@fsiaonma/elpis/nest';
import { ElpisRagAdapter } from '../../adapters/elpis-rag.adapter';
import { resolveJudgeConfig, type LlmJudgeConfig } from '../../engine/llm-judge';
import { runLiveRagCase } from '../../engine/rag-case-runner';
import { buildBankCases } from '../../question-bank/bank-cases';
import { QuestionBankStore } from '../../question-bank/question-bank.store';
import type { BankQuestion } from '../../question-bank/types';
import { EvalRunStore } from '../../rag-eval/eval-run.store';
import { KnowledgeBaseStore } from '../../rag-eval/knowledge-base.store';
import { buildReport, toCaseReport } from '../../rag-eval/report';
import type {
  EvalCaseReport,
  EvalRunRecord,
  EvalRunReport,
  KnowledgeBaseConfig,
} from '../../rag-eval/types';
import { RepoError } from '../../repo/errors';
import { assertSafeHttpUrl } from '../../runtime/security';

const DEFAULT_TOP_K = 5;
const MAX_TOP_K = 20;
/** Questions evaluated at once: each one is a RAG call followed by two judge calls. */
const RUN_CONCURRENCY = 3;
const INTERRUPTED = '评测被中断（服务重启或异常退出），请重新运行。';

export interface KnowledgeBaseInput {
  name?: string;
  baseUrl?: string;
  knowledgeBaseId?: string;
  apiKey?: string;
  topK?: number;
}

/** A knowledge base as the pages see it: no API key, plus what its card shows. */
export interface KnowledgeBaseCard extends Omit<KnowledgeBaseConfig, 'apiKey'> {
  apiKeyHint: string;
  /** Enabled questions in its bank. */
  questionCount: number;
  runCount: number;
  lastRun: Pick<EvalRunRecord, 'id' | 'status' | 'score' | 'startedAt'> | null;
}

export interface StartRunInput {
  name?: string;
  /** How many enabled questions to use; fewer than all means a random sample. */
  questionCount?: number;
  topK?: number;
}

@Injectable()
export class RagEvalService {
  /** Runs driven by this server process: runId → knowledge base id. */
  private readonly activeRuns = new Map<string, string>();

  constructor(
    private readonly kbStore: KnowledgeBaseStore,
    private readonly runStore: EvalRunStore,
    private readonly bankStore: QuestionBankStore,
    private readonly configService: ConfigService,
  ) {}

  private judgeConfig(): LlmJudgeConfig {
    const mock = Boolean((this.configService.get('eval') as { mockMode?: boolean } | undefined)?.mockMode);
    return resolveJudgeConfig(this.configService.get('ai'), mock);
  }

  /** False when scores from the model judge would be placeholders. */
  judgeReady(): boolean {
    const config = this.judgeConfig();
    return !config.mockMode && Boolean(config.provider?.apiKey);
  }

  // ---- Knowledge bases ----

  private async requireKb(kbId: string): Promise<KnowledgeBaseConfig> {
    const kb = await this.kbStore.get(kbId);
    if (!kb) throw new RepoError('NOT_FOUND', '知识库不存在。');
    return kb;
  }

  private async toCard(kb: KnowledgeBaseConfig): Promise<KnowledgeBaseCard> {
    const { apiKey, ...rest } = kb;
    const bank = await this.bankStore.get(kb.id);
    const runs = await this.listRuns(kb.id);
    const last = runs[0];
    return {
      ...rest,
      apiKeyHint: maskKey(apiKey),
      questionCount: bank.questions.filter((q) => q.enabled).length,
      runCount: runs.length,
      lastRun: last ? { id: last.id, status: last.status, score: last.score, startedAt: last.startedAt } : null,
    };
  }

  async listKnowledgeBases(): Promise<KnowledgeBaseCard[]> {
    const all = await this.kbStore.list();
    return Promise.all(all.map((kb) => this.toCard(kb)));
  }

  async getKnowledgeBase(kbId: string): Promise<KnowledgeBaseCard> {
    return this.toCard(await this.requireKb(kbId));
  }

  /** Saves the config and reports whether the service answered for that knowledge base. */
  async saveKnowledgeBase(
    kbId: string | null,
    input: KnowledgeBaseInput,
  ): Promise<KnowledgeBaseCard & { reachable: boolean }> {
    const current = kbId ? await this.requireKb(kbId) : null;
    const now = new Date().toISOString();
    const kb: KnowledgeBaseConfig = {
      id: current?.id ?? `kb-${randomUUID().slice(0, 8)}`,
      name: String(input.name ?? current?.name ?? '').trim(),
      baseUrl: String(input.baseUrl ?? current?.baseUrl ?? '').trim(),
      knowledgeBaseId: String(input.knowledgeBaseId ?? current?.knowledgeBaseId ?? '').trim(),
      // Leaving the key blank while editing keeps the saved one.
      apiKey: String(input.apiKey ?? '').trim() || current?.apiKey || '',
      topK: clampInt(input.topK ?? current?.topK, 1, MAX_TOP_K, DEFAULT_TOP_K),
      createdAt: current?.createdAt ?? now,
      updatedAt: now,
    };
    if (!kb.name || !kb.baseUrl || !kb.knowledgeBaseId || !kb.apiKey) {
      throw new RepoError('INVALID_INPUT', '名称、服务地址、知识库 ID 和 API Key 都必须填写。');
    }
    kb.baseUrl = assertSafeHttpUrl(kb.baseUrl, { allowPrivate: true });

    await this.kbStore.save(kb);
    const remoteName = await new ElpisRagAdapter(kb).knowledgeBaseName();
    return { ...(await this.toCard(kb)), reachable: remoteName !== undefined };
  }

  /** Removes the config together with its question bank and evaluations. */
  async removeKnowledgeBase(kbId: string): Promise<void> {
    await this.requireKb(kbId);
    if ([...this.activeRuns.values()].includes(kbId)) {
      throw new RepoError('INVALID_INPUT', '该知识库有评测正在进行，请等它结束后再删除。');
    }
    await this.runStore.removeByKb(kbId);
    await this.bankStore.remove(kbId);
    await this.kbStore.remove(kbId);
  }

  // ---- Evaluations ----

  /** Newest first. A "running" record nobody is driving was cut off by a restart. */
  async listRuns(kbId: string): Promise<EvalRunRecord[]> {
    const runs = await this.runStore.listByKb(kbId);
    for (const run of runs) {
      if (run.status === 'running' && !this.activeRuns.has(run.id)) {
        run.status = 'failed';
        run.error = INTERRUPTED;
        run.endedAt = new Date().toISOString();
        await this.runStore.save(run);
      }
    }
    return runs;
  }

  async getRun(runId: string): Promise<EvalRunRecord> {
    const run = await this.runStore.get(runId);
    if (!run) throw new RepoError('NOT_FOUND', '评测记录不存在。');
    return run;
  }

  async getReport(runId: string): Promise<{ run: EvalRunRecord; report: EvalRunReport | null }> {
    return { run: await this.getRun(runId), report: await this.runStore.getReport(runId) };
  }

  /** Creates a "running" record and evaluates in the background; pages poll the record. */
  async startRun(kbId: string, input: StartRunInput): Promise<EvalRunRecord> {
    const kb = await this.requireKb(kbId);
    if ([...this.activeRuns.values()].includes(kbId)) {
      throw new RepoError('INVALID_INPUT', '该知识库有评测正在进行，请等它跑完。');
    }
    const enabled = (await this.bankStore.get(kbId)).questions.filter((q) => q.enabled);
    if (enabled.length === 0) {
      throw new RepoError('INVALID_INPUT', '题库里没有启用的题目，请先录入题库。');
    }
    const count = clampInt(input.questionCount, 1, enabled.length, enabled.length);
    const questions = count < enabled.length ? shuffle(enabled).slice(0, count) : enabled;

    const startedAt = new Date().toISOString();
    const run: EvalRunRecord = {
      id: randomUUID(),
      kbId,
      name: String(input.name ?? '').trim() || `评测 ${localStamp(new Date(startedAt))}`,
      status: 'running',
      target: {
        baseUrl: kb.baseUrl,
        knowledgeBaseId: kb.knowledgeBaseId,
        topK: clampInt(input.topK, 1, MAX_TOP_K, kb.topK),
      },
      startedAt,
      total: questions.length,
      done: 0,
      score: null,
      passed: 0,
      failed: 0,
    };
    this.activeRuns.set(run.id, kbId);
    await this.runStore.save(run);

    void this.execute(run, kb, questions).finally(() => this.activeRuns.delete(run.id));
    return run;
  }

  private async execute(run: EvalRunRecord, kb: KnowledgeBaseConfig, questions: BankQuestion[]): Promise<void> {
    // Progress writes are chained so two workers never write the record at once.
    let writes: Promise<void> = Promise.resolve();
    const persist = () => {
      const snapshot = { ...run };
      writes = writes.then(() => this.runStore.save(snapshot));
      return writes;
    };

    try {
      const target = { ...kb, topK: run.target.topK };
      run.target.knowledgeBaseName = await new ElpisRagAdapter(target).knowledgeBaseName();
      await persist();

      const judgeConfig = this.judgeConfig();
      const cases = buildBankCases(kb.id, questions);
      const reports: EvalCaseReport[] = new Array(questions.length);
      let next = 0;
      const worker = async () => {
        for (let i = next++; i < questions.length; i = next++) {
          reports[i] = toCaseReport(questions[i]!, await runLiveRagCase(cases[i]!, target, judgeConfig));
          run.done += 1;
          await persist();
        }
      };
      await Promise.all(Array.from({ length: Math.min(RUN_CONCURRENCY, questions.length) }, worker));

      // When no question got through, the service is unreachable: a 0% report would mislead.
      if (reports.every((c) => c.score === null)) {
        throw new Error(`RAG 服务调用全部失败（${reports[0]!.error}），请确认服务已启动、地址和密钥正确。`);
      }

      run.endedAt = new Date().toISOString();
      const report = buildReport(
        {
          runId: run.id,
          kbId: run.kbId,
          name: run.name,
          target: run.target,
          startedAt: run.startedAt,
          endedAt: run.endedAt,
        },
        reports,
        { mockJudge: !this.judgeReady() },
      );
      await this.runStore.saveReport(report);
      run.status = 'completed';
      run.score = report.score;
      run.passed = report.passed;
      run.failed = report.failed;
    } catch (error) {
      run.status = 'failed';
      run.error = error instanceof Error ? error.message : String(error);
      run.endedAt = new Date().toISOString();
    }
    await persist();
  }
}

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  const n = Math.floor(Number(value));
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

/** "12-18 23:40" in the server's time zone, for default evaluation names. */
function localStamp(d: Date): string {
  const two = (n: number) => String(n).padStart(2, '0');
  return `${two(d.getMonth() + 1)}-${two(d.getDate())} ${two(d.getHours())}:${two(d.getMinutes())}`;
}

function maskKey(key: string): string {
  return key.length <= 8 ? '****' : `${key.slice(0, 4)}…${key.slice(-4)}`;
}

function shuffle<T>(items: T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}
