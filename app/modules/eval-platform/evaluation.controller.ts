import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { BaseController } from '@fsiaonma/elpis/nest';
import { RepoError } from '../../repo/errors';
import { EvalStore } from '../../store/eval.store';
import { EvaluationService } from './evaluation.service';

const BUSINESS_ERROR = 50000;

@Controller('api/proj/evaluation')
export class EvaluationController extends BaseController {
  constructor(
    private readonly store: EvalStore,
    private readonly evaluationService: EvaluationService,
  ) {
    super();
  }

  @Post('run')
  async run(@Body() body: { projectId: string }) {
    try {
      const out = await this.evaluationService.startRun(body.projectId);
      return this.success(out);
    } catch (error) {
      if (error instanceof RepoError) {
        return this.fail(error.message, BUSINESS_ERROR);
      }
      throw error;
    }
  }

  @Get('runs/:projectId')
  async runs(@Param('projectId') projectId: string) {
    return this.success(await this.evaluationService.listRunRecords(projectId));
  }

  @Get('report/:runId')
  async report(@Param('runId') runId: string) {
    const report = await this.store.getReport(runId);
    if (!report) {
      return this.fail('报告不存在', BUSINESS_ERROR);
    }
    return this.success(report);
  }
}