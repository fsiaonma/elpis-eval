import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { AgentError, projectSchema, SCORER, type AgentBatch, type AgentProject, type AgentReport } from '../../domain/agent-eval';
import { validateBatch } from '../../domain/agent-import';
import { snapshotOf } from '../../domain/agent-snapshot';
import { evaluateAgent } from '../../engine/agent-eval';
import { AgentStore } from '../../store/agent.store';

export function buildAgentReport(batch: AgentBatch, project: AgentProject, runId: string, createdAt: string): AgentReport {
  return {
    kind: 'agent', schemaVersion: 1, status: 'completed',
    projectId: project.projectId, projectName: project.projectName, runId, createdAt,
    suite: batch.suite, variant: batch.variant, synthetic: batch.synthetic === true,
    snapshot: snapshotOf(batch), scorer: SCORER, ...evaluateAgent(batch),
  };
}

@Injectable()
export class AgentEvalService {
  constructor(private readonly store: AgentStore) {}

  async create(body: unknown) {
    if (!body || typeof body !== 'object' || !('batch' in body)) throw new AgentError('INVALID');
    const { batch: raw, ...selection } = body;
    const project = projectSchema.safeParse(selection);
    if (!project.success) throw new AgentError('INVALID', 'project');
    const batch = validateBatch(raw);
    const owner = 'projectId' in project.data
      ? (await this.store.runs(project.data.projectId))[0]
      : { projectId: randomUUID(), projectName: project.data.projectName };
    const report = buildAgentReport(batch, owner, randomUUID(), new Date().toISOString());
    await this.store.publish(report);
    return report;
  }
}
