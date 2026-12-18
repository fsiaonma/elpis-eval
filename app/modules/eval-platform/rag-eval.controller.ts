import { Body, Controller, Delete, Get, Param, Post, Put } from '@nestjs/common';
import { BaseController } from '@fsiaonma/elpis/nest';
import { RepoError } from '../../repo/errors';
import { RagEvalService, type KnowledgeBaseInput, type StartRunInput } from './rag-eval.service';

const BUSINESS_ERROR = 50000;

/** Knowledge base cards and their evaluations. */
@Controller('api/proj/kb')
export class RagEvalController extends BaseController {
  constructor(private readonly service: RagEvalService) {
    super();
  }

  /** Expected failures (bad input, missing record) become readable API errors. */
  private async respond<T>(action: () => Promise<T>, metadata?: Record<string, unknown>) {
    try {
      return this.success(await action(), metadata);
    } catch (error) {
      if (error instanceof RepoError) {
        return this.fail(error.message, BUSINESS_ERROR);
      }
      throw error;
    }
  }

  @Get()
  list() {
    return this.respond(() => this.service.listKnowledgeBases(), { judgeReady: this.service.judgeReady() });
  }

  @Post()
  create(@Body() body: KnowledgeBaseInput) {
    return this.respond(() => this.service.saveKnowledgeBase(null, body ?? {}));
  }

  // Declared before `:kbId` so "runs" is never taken for a knowledge base id.
  @Get('runs/:runId')
  run(@Param('runId') runId: string) {
    return this.respond(() => this.service.getRun(runId));
  }

  @Get('runs/:runId/report')
  report(@Param('runId') runId: string) {
    return this.respond(() => this.service.getReport(runId));
  }

  @Get(':kbId')
  get(@Param('kbId') kbId: string) {
    return this.respond(() => this.service.getKnowledgeBase(kbId));
  }

  @Put(':kbId')
  update(@Param('kbId') kbId: string, @Body() body: KnowledgeBaseInput) {
    return this.respond(() => this.service.saveKnowledgeBase(kbId, body ?? {}));
  }

  @Delete(':kbId')
  remove(@Param('kbId') kbId: string) {
    return this.respond(async () => {
      await this.service.removeKnowledgeBase(kbId);
      return { id: kbId };
    });
  }

  @Get(':kbId/runs')
  runs(@Param('kbId') kbId: string) {
    return this.respond(() => this.service.listRuns(kbId));
  }

  @Post(':kbId/runs')
  startRun(@Param('kbId') kbId: string, @Body() body: StartRunInput) {
    return this.respond(() => this.service.startRun(kbId, body ?? {}));
  }
}
