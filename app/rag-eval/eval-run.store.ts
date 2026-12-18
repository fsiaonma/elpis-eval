import { promises as fs } from 'fs';
import * as path from 'path';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@fsiaonma/elpis/nest';
import { listJsonNames, readJsonFile, writeJsonFile } from './json-files';
import type { EvalRunRecord, EvalRunReport } from './types';

const REPORT_SUFFIX = '.report';

/**
 * Evaluations as files under `<dataDir>/evaluations/`: `<runId>.json` is the list row,
 * `<runId>.report.json` the full report written when the run completes.
 */
@Injectable()
export class EvalRunStore {
  private readonly root: string;

  constructor(configService: ConfigService) {
    const evalCfg = (configService.get('eval') ?? {}) as { dataDir?: string };
    this.root = path.join(evalCfg.dataDir ?? './data', 'evaluations');
  }

  private file(runId: string, suffix = ''): string {
    return path.join(this.root, `${runId.replace(/[^A-Za-z0-9_-]/g, '_')}${suffix}.json`);
  }

  /** Runs of one knowledge base, newest first. */
  async listByKb(kbId: string): Promise<EvalRunRecord[]> {
    const runs: EvalRunRecord[] = [];
    for (const name of await listJsonNames(this.root)) {
      if (name.endsWith(REPORT_SUFFIX)) continue;
      const run = await this.get(name);
      if (run?.kbId === kbId) runs.push(run);
    }
    return runs.sort((a, b) => b.startedAt.localeCompare(a.startedAt));
  }

  get(runId: string): Promise<EvalRunRecord | null> {
    return readJsonFile<EvalRunRecord>(this.file(runId));
  }

  save(run: EvalRunRecord): Promise<void> {
    return writeJsonFile(this.file(run.id), run);
  }

  getReport(runId: string): Promise<EvalRunReport | null> {
    return readJsonFile<EvalRunReport>(this.file(runId, REPORT_SUFFIX));
  }

  saveReport(report: EvalRunReport): Promise<void> {
    return writeJsonFile(this.file(report.runId, REPORT_SUFFIX), report);
  }

  async removeByKb(kbId: string): Promise<void> {
    for (const run of await this.listByKb(kbId)) {
      await fs.rm(this.file(run.id), { force: true });
      await fs.rm(this.file(run.id, REPORT_SUFFIX), { force: true });
    }
  }
}
