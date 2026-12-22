import { Module } from '@nestjs/common';
import { AgentStore } from '../../store/agent.store';
import { AgentEvalController } from './agent-eval.controller';
import { AgentEvalService } from './agent-eval.service';
import { BenchmarkController } from './benchmark.controller';
import { DashboardController } from './dashboard.controller';
import { EvaluationController } from './evaluation.controller';
import { ProjectController } from './project.controller';
import { EvalStore } from '../../store/eval.store';
import { ProjectService } from './project.service';
import { EvaluationService } from './evaluation.service';
import { QuestionBankStore } from '../../question-bank/question-bank.store';
import { QuestionBankController } from './question-bank.controller';
import { QuestionBankService } from './question-bank.service';
import { EvalRunStore } from '../../rag-eval/eval-run.store';
import { KnowledgeBaseStore } from '../../rag-eval/knowledge-base.store';
import { RagEvalController } from './rag-eval.controller';
import { RagEvalService } from './rag-eval.service';

@Module({
  controllers: [
    AgentEvalController,
    DashboardController,
    ProjectController,
    EvaluationController,
    BenchmarkController,
    QuestionBankController,
    RagEvalController,
  ],
  providers: [
    AgentStore,
    AgentEvalService,
    EvalStore,
    QuestionBankStore,
    KnowledgeBaseStore,
    EvalRunStore,
    ProjectService,
    EvaluationService,
    QuestionBankService,
    RagEvalService,
  ],
  exports: [EvalStore, ProjectService, EvaluationService],
})
export class EvalPlatformModule {}