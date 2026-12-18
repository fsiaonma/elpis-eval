import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { BaseController, ConfigService } from '@fsiaonma/elpis/nest';
import { RepoError } from '../../repo/errors';
import type { EvaluationProjectMeta, RagTargetConfig } from '../../domain/types';
import { EvalStore } from '../../store/eval.store';
import { ProjectService } from './project.service';
import { readDefaultRagTarget } from './rag-target.util';

const BUSINESS_ERROR = 50000;

@Controller('api/proj/eval-project')
export class ProjectController extends BaseController {
  constructor(
    private readonly store: EvalStore,
    private readonly projectService: ProjectService,
    private readonly configService: ConfigService,
  ) {
    super();
  }

  @Get('list')
  async list(@Query('page') pageRaw?: string, @Query('size') sizeRaw?: string) {
    const page = toPositiveInt(pageRaw, 1);
    const size = toPositiveInt(sizeRaw, 50);
    const all = await this.store.listProjects();
    const rows = all.slice((page - 1) * size, page * size).map(toRow);
    return this.success(rows, { total: all.length, page, size });
  }

  @Get(':id/report')
  async getLatestReport(@Param('id') id: string) {
    const meta = await this.store.getProject(id);
    if (!meta) {
      return this.fail('项目不存在', BUSINESS_ERROR);
    }
    const runs = await this.store.listRuns(id);
    if (runs.length === 0) {
      return this.fail('还没有评测记录，请先点击「开始评测」。', BUSINESS_ERROR);
    }
    // Runs that are still going or failed have no report.
    const latest = runs.find((run) => run.status === 'completed');
    const report = latest ? await this.store.getReport(latest.runId) : null;
    if (!report) {
      return this.fail('最近一次评测没有生成报告。', BUSINESS_ERROR);
    }
    return this.success({ report, run: latest });
  }

  @Get(':id')
  async getOne(@Param('id') id: string) {
    const meta = await this.store.getProject(id);
    if (!meta) {
      return this.fail('项目不存在', BUSINESS_ERROR);
    }
    const profile = await this.store.getProfile(id);
    const plan = await this.store.getPlan(id);
    const cases = await this.store.listCases(id);
  const runs = await this.store.listRuns(id);
    return this.success({ meta: toRow(meta), profile, plan, cases, runs });
  }

  @Post(':id/rag-target')
  async saveRagTarget(@Param('id') id: string, @Body() body: RagTargetConfig) {
    const meta = await this.store.getProject(id);
    if (!meta) {
      return this.fail('项目不存在', BUSINESS_ERROR);
    }
    // A blank key keeps the one already in effect, so the form never has to echo secrets back.
    const current = (await this.store.getRagTarget(id)) ?? readDefaultRagTarget(this.configService);
    const apiKey = body.apiKey?.trim() || current?.apiKey;
    if (!body.baseUrl?.trim() || !body.knowledgeBaseId?.trim() || !apiKey) {
      return this.fail('服务地址、知识库 ID 和 API Key 都必须填写。', BUSINESS_ERROR);
    }
    await this.store.saveRagTarget(id, {
      baseUrl: body.baseUrl.trim(),
      knowledgeBaseId: body.knowledgeBaseId.trim(),
      apiKey,
      topK: body.topK,
      scoreThreshold: body.scoreThreshold,
    });
    meta.runtime.status = 'ready';
    meta.runtime.missingConfiguration = meta.runtime.missingConfiguration.filter(
      (m) => !m.includes('RAG target'),
    );
    meta.updatedAt = new Date().toISOString();
    await this.store.saveProject(meta);
    return this.success({ saved: true });
  }

  @Get(':id/rag-target')
  async getRagTarget(@Param('id') id: string) {
    const meta = await this.store.getProject(id);
    if (!meta) {
      return this.fail('项目不存在', BUSINESS_ERROR);
    }
    // `source` tells the UI which target a run will use: this project's saved one,
    // the config default, or none (live RAG cases get skipped).
    const saved = await this.store.getRagTarget(id);
    const target = saved ?? readDefaultRagTarget(this.configService);
    if (!target) {
      return this.success({ configured: false, source: 'none' });
    }
    return this.success({
      configured: Boolean(saved),
      source: saved ? 'project' : 'default',
      baseUrl: target.baseUrl,
      knowledgeBaseId: target.knowledgeBaseId,
      topK: target.topK,
      scoreThreshold: target.scoreThreshold,
      apiKeyHint: maskKey(target.apiKey),
    });
  }

  @Post()
  async create(@Body() body: { name?: string; input: string; kind?: 'github' | 'local' | 'api' }) {
    try {
      const meta = await this.projectService.createFromInput(body);
      return this.success(toRow(meta));
    } catch (error) {
      if (error instanceof RepoError) {
        return this.fail(error.message, BUSINESS_ERROR);
      }
      throw error;
    }
  }
}

function toPositiveInt(value: unknown, fallback: number): number {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : fallback;
}

function maskKey(key: string): string {
  if (key.length <= 8) return '****';
  return `${key.slice(0, 4)}…${key.slice(-4)}`;
}

function toRow(meta: EvaluationProjectMeta) {
  return {
    ...meta,
    capabilities: meta.profile?.aiCapabilities?.join(', ') ?? '-',
    modes: meta.plan?.modes?.join(', ') ?? '-',
    detail: meta.error ?? meta.plan?.rationale?.slice(0, 120) ?? '',
  };
}