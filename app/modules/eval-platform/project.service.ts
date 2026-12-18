import { promises as fs } from 'fs';
import * as path from 'path';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@fsiaonma/elpis/nest';
import { analyzeWorkspace } from '../../analyzer/project-analyzer';
import { generateCasesFromProfile } from '../../dataset/dataset-generator';
import { buildEvaluationPlan } from '../../planner/evaluation-planner';
import { loadBenchmarks } from '../../benchmark/loader';
import { discoverRuntime } from '../../runtime/discovery';
import { runGit } from '../../repo/git';
import { assertLocalPathAllowed, parseRepoInput, type RepoSource } from '../../repo/source';
import { RepoError } from '../../repo/errors';
import { WorkspaceReader } from '../../repo/workspace-reader';
import type { ProjectInput, ProjectProfile } from '../../domain/types';
import { EvalStore } from '../../store/eval.store';
import { assertSafeHttpUrl } from '../../runtime/security';
import { jobStart } from '@fsiaonma/elpis';

interface EvalConfig {
  dataDir?: string;
  benchmarkDir?: string;
  allowedLocalRoots?: string[];
  clone?: { timeoutMs?: number; maxFiles?: number; maxFileBytes?: number; maxTotalBytes?: number };
  sandbox?: { enabled?: boolean };
}

@Injectable()
export class ProjectService {
  constructor(
    private readonly store: EvalStore,
    private readonly configService: ConfigService,
  ) {}

  private evalCfg(): EvalConfig {
    return (this.configService.get('eval') ?? {}) as EvalConfig;
  }

  async createFromInput(body: { name?: string; input: string; kind?: ProjectInput['kind'] }) {
    const kind = body.kind ?? inferKind(body.input);
    const input: ProjectInput = { kind, value: body.input.trim() };
    if (kind === 'api') {
      input.apiConfig = { baseUrl: assertSafeHttpUrl(body.input, { allowPrivate: process.env.EVAL_ALLOW_PRIVATE_API === '1' }) };
    }

    const runtime = discoverRuntime(emptyProfile(body.name ?? 'New Project'), {
      sandboxEnabled: Boolean(this.evalCfg().sandbox?.enabled),
      hasApiTarget: kind === 'api',
      modelKeyConfigured: this.modelKeyConfigured(),
    });

    const meta = await this.store.createProject({
      name: body.name ?? defaultName(input),
      input,
      runtime,
    });

    meta.status = 'analyzing';
    meta.updatedAt = new Date().toISOString();
    await this.store.saveProject(meta);
    // Cloning and scanning a large repository can outlast a request: run in the background.
    void jobStart('project-analyze', { input: { projectId: meta.id } }).catch(async (error) => {
      const current = await this.store.getProject(meta.id);
      if (!current || current.status !== 'analyzing') return;
      current.status = 'failed';
      current.error = error instanceof Error ? error.message : String(error);
      current.updatedAt = new Date().toISOString();
      await this.store.saveProject(current);
    });
    return meta;
  }

  async analyzeProject(projectId: string): Promise<void> {
    const meta = await this.store.getProject(projectId);
    if (!meta) {
      throw new RepoError('NOT_FOUND', '项目不存在');
    }

    meta.status = 'analyzing';
    meta.updatedAt = new Date().toISOString();
    await this.store.saveProject(meta);

    try {
      const workspaceRoot = await this.materializeWorkspace(meta.input, projectId);
      const limits = this.evalCfg().clone ?? {};
      const reader = new WorkspaceReader(workspaceRoot, {
        maxFiles: limits.maxFiles ?? 20_000,
        maxFileBytes: limits.maxFileBytes ?? 1024 * 1024,
        maxTotalBytes: limits.maxTotalBytes ?? 100 * 1024 * 1024,
      });
      await reader.scan();

      const profile = await analyzeWorkspace(reader, meta.name);
      await this.store.saveProfile(projectId, profile);

      const benchmarks = await loadBenchmarks(this.evalCfg().benchmarkDir ?? './benchmarks');
      const plan = buildEvaluationPlan(profile, benchmarks);
      await this.store.savePlan(projectId, plan);

      const cases = generateCasesFromProfile(projectId, profile, plan.modes);
      await this.store.saveCases(projectId, cases);

      meta.profile = profile;
      meta.plan = plan;
      meta.runtime = discoverRuntime(profile, {
        sandboxEnabled: Boolean(this.evalCfg().sandbox?.enabled),
        hasApiTarget: meta.input.kind === 'api',
        modelKeyConfigured: this.modelKeyConfigured(),
      });
      meta.status = 'ready';
      meta.name = profile.projectName;
      meta.error = undefined;
    } catch (error) {
      meta.status = 'failed';
      meta.error = error instanceof Error ? error.message : String(error);
    }
    meta.updatedAt = new Date().toISOString();
    await this.store.saveProject(meta);
  }

  private async materializeWorkspace(input: ProjectInput, projectId: string): Promise<string> {
    const dest = this.store.workspacePath(projectId);
    await fs.rm(dest, { recursive: true, force: true });
    await fs.mkdir(dest, { recursive: true });

    if (input.kind === 'github' || input.kind === 'local') {
      const source = await parseRepoInput(input.value);
      if (source.kind === 'local') {
        assertLocalPathAllowed(source.path, this.evalCfg().allowedLocalRoots ?? []);
        await copyTree(source.path, dest);
        return dest;
      }
      const timeoutMs = this.evalCfg().clone?.timeoutMs ?? 300_000;
      await runGit(['clone', '--depth', '1', source.cloneUrl, dest], { timeoutMs });
      return dest;
    }

    if (input.kind === 'api') {
      await fs.writeFile(
        path.join(dest, 'API_TARGET.json'),
        JSON.stringify(input.apiConfig ?? { baseUrl: input.value }, null, 2),
        'utf8',
      );
      return dest;
    }

    throw new RepoError('INVALID_INPUT', '不支持的输入类型');
  }

  private modelKeyConfigured(): boolean {
    const ai = (this.configService.get('ai') ?? {}) as {
      llm?: { models?: Record<string, { apiKey?: string }> };
    };
    const mock = Boolean((this.configService.get('eval') as { mockMode?: boolean })?.mockMode);
    if (mock) return true;
    const models = ai.llm?.models ?? {};
    return Object.values(models).some((m) => Boolean(m.apiKey));
  }
}

function inferKind(input: string): ProjectInput['kind'] {
  if (/github\.com/i.test(input) || input.startsWith('git@github.com:')) {
    return 'github';
  }
  if (/^https?:\/\//i.test(input)) {
    return 'api';
  }
  return 'local';
}

function defaultName(input: ProjectInput): string {
  if (input.kind === 'github') {
    const m = input.value.match(/github\.com\/([^/]+)\/([^/]+)/i);
    if (m) return `${m[1]}/${m[2]}`;
  }
  return input.value.split(/[/\\]/).pop() || 'Project';
}

function emptyProfile(name: string): ProjectProfile {
  return {
    projectName: name,
    description: '',
    languages: [],
    frameworks: [],
    architecture: [],
    coreModules: [],
    aiCapabilities: ['unknown'],
    models: [],
    agents: [],
    tools: [],
    skills: [],
    dataSources: [],
    apiEndpoints: [],
    runtimeEntry: [],
    dependencies: [],
    externalServices: [],
    evaluationOpportunities: ['artifact'],
    evidence: [],
  };
}

async function copyTree(src: string, dest: string): Promise<void> {
  await fs.cp(src, dest, {
    recursive: true,
    filter: (source) => {
      const base = path.basename(source);
      return base !== 'node_modules' && base !== '.git';
    },
  });
}