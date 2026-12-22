import { randomUUID } from 'node:crypto';
import { link, mkdir, readFile, readdir, unlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@fsiaonma/elpis/nest';
import { z } from 'zod';
import { AgentError, type AgentProject, type AgentReport, type AgentRun } from '../domain/agent-eval';

function uuid(value: string) {
  if (!z.string().uuid().safeParse(value).success) throw new AgentError('INVALID', 'id');
  return value;
}

// One immutable file per completed run. A project's first publication also creates
// the project, so there is no second index to repair after an interrupted import.
@Injectable()
export class AgentStore {
  private readonly root: string;

  constructor(config: ConfigService) {
    const { dataDir } = (config.get('eval') ?? {}) as { dataDir?: string };
    this.root = join(dataDir ?? './data', 'agent-eval', 'v1');
  }

  async publish(report: AgentReport) {
    const file = join(this.root, `${uuid(report.runId)}.json`);
    await mkdir(this.root, { recursive: true, mode: 0o700 });
    const temp = join(this.root, `${randomUUID()}.tmp`);
    try {
      await writeFile(temp, JSON.stringify(report), { flag: 'wx', mode: 0o600 });
      // link is atomic and unlike rename never overwrites an existing report.
      await link(temp, file);
    } finally {
      await unlink(temp).catch(() => undefined);
    }
  }

  async get(runId: string): Promise<AgentReport> {
    const file = join(this.root, `${uuid(runId)}.json`);
    const raw = await readFile(file, 'utf8').catch((error: NodeJS.ErrnoException) => {
      if (error.code === 'ENOENT') throw new AgentError('NOT_FOUND', 'runId');
      throw error;
    });
    const report = JSON.parse(raw) as AgentReport;
    if (report.kind !== 'agent' || report.schemaVersion !== 1 || report.runId !== runId ||
        report.status !== 'completed' || !Array.isArray(report.cases)) throw new AgentError('STORAGE');
    return report;
  }

  private async list(): Promise<AgentRun[]> {
    const files = await readdir(this.root).catch((error: NodeJS.ErrnoException) => {
      if (error.code === 'ENOENT') return [];
      throw error;
    });
    const rows: AgentRun[] = [];
    for (const name of files) {
      if (!name.endsWith('.json')) continue;
      const { cases: _, ...row } = await this.get(name.slice(0, -5));
      rows.push(row);
    }
    return rows.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async runs(projectId: string) {
    uuid(projectId);
    const rows = (await this.list()).filter(r => r.projectId === projectId);
    if (!rows.length) throw new AgentError('NOT_FOUND', 'projectId');
    return rows;
  }

  async projects(): Promise<AgentProject[]> {
    const projects = new Map<string, AgentProject>();
    for (const { projectId, projectName } of await this.list()) projects.set(projectId, { projectId, projectName });
    return [...projects.values()];
  }
}
