import type { JobDefinition } from '@fsiaonma/elpis';
import { EvaluationService } from '../modules/eval-platform/evaluation.service';

interface RunInput {
  projectId: string;
  /** Record created by the server before the job started; absent when run from the CLI. */
  runId?: string;
}

const evaluationRun: JobDefinition<RunInput> = {
  name: 'evaluation-run',
  async run(ctx) {
    const input = ctx.input as RunInput;
    const service = ctx.get(EvaluationService);
    await service.executeRun(input.projectId, input.runId);
    return { projectId: input.projectId };
  },
};

export default evaluationRun;