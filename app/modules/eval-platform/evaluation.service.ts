import { Injectable } from '@nestjs/common';
import { jobStart } from '@fsiaonma/elpis';
import { runBenchmark } from '../../benchmark/runner';
import { loadBenchmarks } from '../../benchmark/loader';
import { isLiveRagCase, runEvaluation } from '../../engine/evaluation-engine';
import { buildBankCases } from '../../question-bank/bank-cases';
import { QuestionBankStore } from '../../question-bank/question-bank.store';
import { EvalStore } from '../../store/eval.store';
import { promises as fs } from 'fs';
import * as path from 'path';
import { ConfigService } from '@fsiaonma/elpis/nest';
import { RepoError } from '../../repo/errors';
import { readDefaultRagTarget } from './rag-target.util';
import { randomUUID } from 'crypto';
import type { EvaluationRunStatus, RagTargetConfig, RunTarget } from '../../domain/types';
import { ElpisRagAdapter } from '../../adapters/elpis-rag.adapter';

export interface RunRecord {
  runId: string;
  status: EvaluationRunStatus;
  startedAt: string;
  endedAt?: string;
  error?: string;
  target?: RunTarget;
  ragQualityScore: number | null;
  /** RAG questions that were actually sent, and how many reached the pass line. */
  questions: number;
  passed: number;
}

@Injectable()
export class EvaluationService {
  constructor(
    private readonly store: EvalStore,
    private readonly bankStore: QuestionBankStore,
    private readonly configService: ConfigService,
  ) {}

  /** Runs started by this server process that have not finished yet: projectId → runId. */
  private readonly activeRuns = new Map<string, string>();

  /** Creates a "running" record and starts the run in the background; callers poll the records. */
  async startRun(projectId: string): Promise<{ projectId: string; runId: string }> {
    const meta = await this.store.getProject(projectId);
    const profile = meta ? ((await this.store.getProfile(projectId)) ?? meta.profile) : null;
    if (this.activeRuns.has(projectId)) {
      throw new RepoError('INVALID_INPUT', '评测正在进行中，请等它跑完。');
    }
    // "running" without an active run is left over from a restart, so it may run again.
    const runnable = meta && ['ready', 'completed', 'failed', 'running'].includes(meta.status);
    if (!runnable || !profile) {
      throw new RepoError('INVALID_INPUT', '项目尚未分析完成，暂时不能评测');
    }

    const ragTarget = await this.ragTargetOf(projectId);
    const runId = randomUUID();
    this.activeRuns.set(projectId, runId);
    await this.store.saveRun({
      runId,
      projectId,
      target: ragTarget
        ? { baseUrl: ragTarget.baseUrl, knowledgeBaseId: ragTarget.knowledgeBaseId }
        : undefined,
      status: 'running',
      caseResults: [],
      metrics: [],
      overallScore: null,
      scoringRule: '',
      startedAt: new Date().toISOString(),
    });

    // A run takes minutes (one live call plus judge calls per question): do not await it.
    void jobStart('evaluation-run', { input: { projectId, runId } })
      .catch((error) => this.failRun(runId, error))
      .finally(() => this.activeRuns.delete(projectId));
    return { projectId, runId };
  }

  private async ragTargetOf(projectId: string): Promise<RagTargetConfig | null> {
    return (await this.store.getRagTarget(projectId)) ?? readDefaultRagTarget(this.configService);
  }

  /** One row per run, newest first, with the numbers the record list shows. */
  async listRunRecords(projectId: string): Promise<RunRecord[]> {
    const runs = await this.store.listRuns(projectId);
    const records: RunRecord[] = [];
    for (const run of runs) {
      if (run.status === 'running' && this.activeRuns.get(projectId) !== run.runId) {
        await this.failRun(run.runId, new Error('评测被中断（服务重启或异常退出），请重新运行。'));
        run.status = 'failed';
        run.error = '评测被中断（服务重启或异常退出），请重新运行。';
      }
      const rag = run.caseResults.filter((r) => r.executionKind === 'live_rag' && !r.skipped);
      const report = run.status === 'completed' ? await this.store.getReport(run.runId) : null;
      records.push({
        runId: run.runId,
        status: run.status,
        startedAt: run.startedAt,
        endedAt: run.endedAt,
        error: run.error,
        target: run.target,
        ragQualityScore: report?.overview.ragQualityScore ?? null,
        questions: rag.length,
        passed: rag.filter((r) => r.passed).length,
      });
    }
    return records;
  }

  /** Marks a still-running record as failed (job crash, or a run cut off by a restart). */
  private async failRun(runId: string, error: unknown): Promise<void> {
    const run = await this.store.getRun(runId);
    if (!run || run.status !== 'running') return;
    run.status = 'failed';
    run.error = error instanceof Error ? error.message : String(error);
    run.endedAt = new Date().toISOString();
    await this.store.saveRun(run);
  }

  async executeRun(projectId: string, runId?: string): Promise<void> {
    const meta = await this.store.getProject(projectId);
    const profile = (await this.store.getProfile(projectId)) ?? meta?.profile;
    const storedCases = await this.store.listCases(projectId);
    if (!meta || !profile) {
      throw new RepoError('NOT_FOUND', '项目缺少分析结果');
    }

    meta.status = 'running';
    delete meta.error;
    meta.updatedAt = new Date().toISOString();
    await this.store.saveProject(meta);

    try {
      const ragTarget = await this.ragTargetOf(projectId);
      const evalCfg = (this.configService.get('eval') ?? {}) as { mockMode?: boolean };

      // RAG questions come from the knowledge base's question bank at run time. Live cases
      // stored by an earlier analysis (the old built-in handbook questions) are dropped.
      const cases = storedCases.filter((c) => !isLiveRagCase(c));
      if (ragTarget && profile.aiCapabilities.includes('rag_application')) {
        const bank = await this.bankStore.get(ragTarget.knowledgeBaseId);
        cases.push(...buildBankCases(projectId, bank.questions));
      }

      const record = runId ? await this.store.getRun(runId) : null;
      let target: RunTarget | undefined;
      if (ragTarget) {
        target = {
          baseUrl: ragTarget.baseUrl,
          knowledgeBaseId: ragTarget.knowledgeBaseId,
          knowledgeBaseName: await new ElpisRagAdapter(ragTarget).knowledgeBaseName(),
        };
        // Saved right away so a run that fails later still shows the knowledge base name.
        if (record) await this.store.saveRun({ ...record, target });
      }
      const { result, report } = await runEvaluation({
        projectId,
        runId,
        startedAt: record?.startedAt,
        target,
        profile,
        cases,
        ragTarget,
        aiConfig: this.configService.get('ai'),
        evalMockMode: Boolean(evalCfg.mockMode),
      });
      // When no question got through, the service is unreachable: a 0% report would mislead.
      const sent = result.caseResults.filter((r) => r.executionKind === 'live_rag' && !r.skipped);
      if (sent.length > 0 && sent.every((r) => r.failureType === 'rag_api')) {
        throw new Error(
          `RAG 服务调用全部失败（${sent[0]!.failureReason ?? '未知错误'}），请确认服务已启动、地址和密钥正确。`,
        );
      }
      await this.store.saveRun(result);
      await this.store.saveReport(report);
      meta.status = 'completed';
    } catch (error) {
      meta.status = 'failed';
      meta.error = error instanceof Error ? error.message : String(error);
      if (runId) await this.failRun(runId, error);
    }
    meta.updatedAt = new Date().toISOString();
    await this.store.saveProject(meta);
  }

  async runBenchmarkById(benchmarkId: string) {
    const dir = (this.configService.get('eval') as { benchmarkDir?: string })?.benchmarkDir ?? './benchmarks';
    const all = await loadBenchmarks(dir);
    const manifest = all.find((b) => b.benchmarkId === benchmarkId);
    if (!manifest) {
      throw new RepoError('NOT_FOUND', `基准 ${benchmarkId} 不存在`);
    }
    const fixtureRoot = path.isAbsolute(manifest.source)
      ? manifest.source
      : path.join(process.cwd(), manifest.source);
    const hasFixture = await fs.stat(fixtureRoot).then((s) => s.isDirectory()).catch(() => false);
    const outcome = await runBenchmark(
      manifest,
      manifest.adapter === 'rag'
        ? { aiCapabilities: ['rag_application'], description: 'RAG knowledge base product' }
        : undefined,
      hasFixture ? { repoRoot: fixtureRoot } : undefined,
    );
    await this.store.saveRun(outcome.result);
    await this.store.saveReport(outcome.report);
    return outcome;
  }
}