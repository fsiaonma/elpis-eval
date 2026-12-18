import { Controller, Get, Param, Post } from '@nestjs/common';
import { BaseController, ConfigService } from '@fsiaonma/elpis/nest';
import { loadBenchmarks } from '../../benchmark/loader';
import { RepoError } from '../../repo/errors';
import { EvaluationService } from './evaluation.service';

const BUSINESS_ERROR = 50000;

@Controller('api/proj/benchmark')
export class BenchmarkController extends BaseController {
  constructor(
    private readonly configService: ConfigService,
    private readonly evaluationService: EvaluationService,
  ) {
    super();
  }

  @Get('list')
  async list() {
    const dir = (this.configService.get('eval') as { benchmarkDir?: string })?.benchmarkDir ?? './benchmarks';
    const benchmarks = await loadBenchmarks(dir);
    return this.success(
      benchmarks.map((b) => ({
        benchmarkId: b.benchmarkId,
        version: b.version,
        evaluationType: b.evaluationType,
        adapter: b.adapter,
        caseCount: b.cases.length,
        description: b.description,
      })),
    );
  }

  @Get(':id')
  async getOne(@Param('id') id: string) {
    const dir = (this.configService.get('eval') as { benchmarkDir?: string })?.benchmarkDir ?? './benchmarks';
    const benchmarks = await loadBenchmarks(dir);
    const manifest = benchmarks.find((b) => b.benchmarkId === id);
    if (!manifest) {
      return this.fail('基准不存在', BUSINESS_ERROR);
    }
    return this.success(manifest);
  }

  @Post(':id/run')
  async run(@Param('id') id: string) {
    try {
      const outcome = await this.evaluationService.runBenchmarkById(id);
      return this.success({ runId: outcome.result.runId, overview: outcome.report.overview });
    } catch (error) {
      if (error instanceof RepoError) {
        return this.fail(error.message, BUSINESS_ERROR);
      }
      throw error;
    }
  }
}