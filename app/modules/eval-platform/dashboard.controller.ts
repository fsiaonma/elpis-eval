import { Controller, Get } from '@nestjs/common';
import { BaseController, ConfigService } from '@fsiaonma/elpis/nest';
import { loadBenchmarks } from '../../benchmark/loader';
import { EvalStore } from '../../store/eval.store';

@Controller('api/proj/eval-dashboard')
export class DashboardController extends BaseController {
  constructor(
    private readonly store: EvalStore,
    private readonly configService: ConfigService,
  ) {
    super();
  }

  @Get('stats')
  async stats() {
    const projects = await this.store.listProjects();
    const evalCfg = (this.configService.get('eval') ?? {}) as {
      mockMode?: boolean;
      benchmarkDir?: string;
      sandbox?: { enabled?: boolean };
    };
    const benchmarks = await loadBenchmarks(evalCfg.benchmarkDir ?? './benchmarks');

    return this.success({
      projectCount: projects.length,
      completedCount: projects.filter((p) => p.status === 'completed').length,
      analyzingCount: projects.filter((p) => p.status === 'analyzing').length,
      benchmarkCount: benchmarks.length,
      mockMode: Boolean(evalCfg.mockMode),
      sandboxEnabled: Boolean(evalCfg.sandbox?.enabled),
      tagline: 'Understand. Evaluate. Improve.',
    });
  }
}