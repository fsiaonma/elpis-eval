import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { BaseController } from '@fsiaonma/elpis/nest';
import { AgentError } from '../../domain/agent-eval';
import { compareAgent } from '../../engine/agent-compare';
import { AgentStore } from '../../store/agent.store';
import { AgentEvalService } from './agent-eval.service';

@Controller('api/proj/agent-eval')
export class AgentEvalController extends BaseController {
  constructor(private readonly service: AgentEvalService, private readonly store: AgentStore) {
    super();
  }

  private async respond<T>(action: () => Promise<T>) {
    try {
      return this.success(await action());
    } catch (error) {
      return this.fail(error instanceof AgentError ? error.message : 'STORAGE', 50000);
    }
  }

  @Post('runs')
  create(@Body() body: unknown) {
    return this.respond(() => this.service.create(body));
  }

  @Get('projects')
  projects() {
    return this.respond(() => this.store.projects());
  }

  @Get('runs')
  runs(@Query('projectId') projectId: string) {
    return this.respond(() => this.store.runs(projectId));
  }

  @Get('runs/:runId')
  report(@Param('runId') runId: string) {
    return this.respond(() => this.store.get(runId));
  }

  @Get('compare')
  compare(@Query('base') base: string, @Query('candidate') candidate: string) {
    return this.respond(async () => {
      const [a, b] = await Promise.all([this.store.get(base), this.store.get(candidate)]);
      return compareAgent(a, b);
    });
  }
}
