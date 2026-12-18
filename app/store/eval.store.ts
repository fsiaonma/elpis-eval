import { randomUUID } from 'crypto';
import { promises as fs } from 'fs';
import * as path from 'path';
import { Injectable, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@fsiaonma/elpis/nest';
import type {
  EvaluationCase,
  EvaluationPlan,
  EvaluationProjectMeta,
  EvaluationReport,
  EvaluationResult,
  ProjectProfile,
  RagTargetConfig,
} from '../domain/types';

function stampId(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const h = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  const s = String(d.getSeconds()).padStart(2, '0');
  return `${y}${m}${day}-${h}${min}${s}-${randomUUID().slice(0, 6)}`;
}

@Injectable()
export class EvalStore implements OnModuleInit {
  readonly dataDir: string;
  private projectsDir!: string;
  private casesDir!: string;
  private runsDir!: string;
  private reportsDir!: string;
  private workspacesDir!: string;

  constructor(private readonly configService: ConfigService) {
    const evalCfg = (configService.get('eval') ?? {}) as { dataDir?: string };
    this.dataDir = evalCfg.dataDir ?? './data';
  }

  async onModuleInit(): Promise<void> {
    this.projectsDir = path.join(this.dataDir, 'projects');
    this.casesDir = path.join(this.dataDir, 'cases');
    this.runsDir = path.join(this.dataDir, 'runs');
    this.reportsDir = path.join(this.dataDir, 'reports');
    this.workspacesDir = path.join(this.dataDir, 'workspaces');
    await Promise.all(
      [this.projectsDir, this.casesDir, this.runsDir, this.reportsDir, this.workspacesDir].map((d) =>
        fs.mkdir(d, { recursive: true }),
      ),
    );
  }

  workspacePath(projectId: string): string {
    return path.join(this.workspacesDir, projectId);
  }

  async listProjects(): Promise<EvaluationProjectMeta[]> {
    const files = await fs.readdir(this.projectsDir).catch(() => [] as string[]);
    const metas: EvaluationProjectMeta[] = [];
    for (const file of files) {
      if (!file.endsWith('.json')) continue;
      if (file.includes('.profile.') || file.includes('.plan.')) continue;
      const meta = await this.readJson<EvaluationProjectMeta>(path.join(this.projectsDir, file));
      if (meta?.id && meta.updatedAt) metas.push(meta);
    }
    return metas.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  async getProject(id: string): Promise<EvaluationProjectMeta | null> {
    return this.readJson(path.join(this.projectsDir, `${id}.json`));
  }

  async saveProject(meta: EvaluationProjectMeta): Promise<void> {
    await this.writeJson(path.join(this.projectsDir, `${meta.id}.json`), meta);
  }

  async createProject(
    partial: Pick<EvaluationProjectMeta, 'name' | 'input' | 'runtime'>,
  ): Promise<EvaluationProjectMeta> {
    const now = new Date().toISOString();
    const meta: EvaluationProjectMeta = {
      id: stampId(),
      status: 'created',
      createdAt: now,
      updatedAt: now,
      ...partial,
    };
    await this.saveProject(meta);
    return meta;
  }

  async saveProfile(projectId: string, profile: ProjectProfile): Promise<void> {
    await this.writeJson(path.join(this.projectsDir, `${projectId}.profile.json`), profile);
  }

  async getProfile(projectId: string): Promise<ProjectProfile | null> {
    return this.readJson(path.join(this.projectsDir, `${projectId}.profile.json`));
  }

  async savePlan(projectId: string, plan: EvaluationPlan): Promise<void> {
    await this.writeJson(path.join(this.projectsDir, `${projectId}.plan.json`), plan);
  }

  async getPlan(projectId: string): Promise<EvaluationPlan | null> {
    return this.readJson(path.join(this.projectsDir, `${projectId}.plan.json`));
  }

  async listCases(projectId: string): Promise<EvaluationCase[]> {
    const cases = await this.readJson<EvaluationCase[]>(path.join(this.casesDir, `${projectId}.json`));
    return cases ?? [];
  }

  async saveCases(projectId: string, cases: EvaluationCase[]): Promise<void> {
    await this.writeJson(path.join(this.casesDir, `${projectId}.json`), cases);
  }

  async getRagTarget(projectId: string): Promise<RagTargetConfig | null> {
    return this.readJson(path.join(this.projectsDir, `${projectId}.target.json`));
  }

  async saveRagTarget(projectId: string, target: RagTargetConfig): Promise<void> {
    await this.writeJson(path.join(this.projectsDir, `${projectId}.target.json`), target);
  }

  async saveRun(result: EvaluationResult): Promise<void> {
    await this.writeJson(path.join(this.runsDir, `${result.runId}.json`), result);
  }

  async listRuns(projectId: string): Promise<EvaluationResult[]> {
    const files = await fs.readdir(this.runsDir).catch(() => [] as string[]);
    const runs: EvaluationResult[] = [];
    for (const file of files) {
      if (!file.endsWith('.json')) continue;
      const run = await this.readJson<EvaluationResult>(path.join(this.runsDir, file));
      if (run && run.projectId === projectId) runs.push(run);
    }
    return runs.sort((a, b) => b.startedAt.localeCompare(a.startedAt));
  }

  async getRun(runId: string): Promise<EvaluationResult | null> {
    return this.readJson(path.join(this.runsDir, `${runId}.json`));
  }

  async saveReport(report: EvaluationReport): Promise<void> {
    await this.writeJson(path.join(this.reportsDir, `${report.runId}.json`), report);
  }

  async getReport(runId: string): Promise<EvaluationReport | null> {
    return this.readJson(path.join(this.reportsDir, `${runId}.json`));
  }

  private async readJson<T>(file: string): Promise<T | null> {
    const text = await fs.readFile(file, 'utf8').catch(() => null);
    if (!text) return null;
    try {
      return JSON.parse(text) as T;
    } catch {
      return null;
    }
  }

  private async writeJson(file: string, value: unknown): Promise<void> {
    await fs.mkdir(path.dirname(file), { recursive: true });
    await fs.writeFile(file, JSON.stringify(value, null, 2), 'utf8');
  }
}