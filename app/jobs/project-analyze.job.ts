import type { JobDefinition } from '@fsiaonma/elpis';
import { ProjectService } from '../modules/eval-platform/project.service';

interface AnalyzeInput {
  projectId: string;
}

const projectAnalyze: JobDefinition<AnalyzeInput> = {
  name: 'project-analyze',
  async run(ctx) {
    const input = ctx.input as AnalyzeInput;
    const service = ctx.get(ProjectService);
    await service.analyzeProject(input.projectId);
    return { projectId: input.projectId };
  },
};

export default projectAnalyze;