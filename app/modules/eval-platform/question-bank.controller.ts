import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { BaseController } from '@fsiaonma/elpis/nest';
import { RepoError } from '../../repo/errors';
import { MAX_UPLOAD_BYTES, QuestionBankService, type QuestionInput } from './question-bank.service';

const BUSINESS_ERROR = 50000;

/** Question bank of one knowledge base card. */
@Controller('api/proj/question-bank')
export class QuestionBankController extends BaseController {
  constructor(private readonly service: QuestionBankService) {
    super();
  }

  /** Expected failures (bad input, missing target) become readable API errors. */
  private async respond<T>(action: () => Promise<T>) {
    try {
      return this.success(await action());
    } catch (error) {
      if (error instanceof RepoError) {
        return this.fail(error.message, BUSINESS_ERROR);
      }
      throw error;
    }
  }

  @Get(':kbId')
  get(@Param('kbId') kbId: string) {
    return this.respond(() => this.service.getBank(kbId));
  }

  @Post(':kbId/documents')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: MAX_UPLOAD_BYTES } }))
  upload(
    @Param('kbId') kbId: string,
    @UploadedFile() file?: { buffer: Buffer; originalname: string; size: number },
  ) {
    return this.respond(async () => {
      if (!file) throw new RepoError('INVALID_INPUT', '没有收到文件。');
      return this.service.addDocument(kbId, file);
    });
  }

  @Delete(':kbId/documents/:documentId')
  removeDocument(@Param('kbId') kbId: string, @Param('documentId') documentId: string) {
    return this.respond(async () => {
      await this.service.removeDocument(kbId, documentId);
      return { id: documentId };
    });
  }

  @Post(':kbId/generate')
  generate(@Param('kbId') kbId: string, @Body() body: { count?: number; documentIds?: string[] }) {
    return this.respond(() => this.service.startGeneration(kbId, body ?? {}));
  }

  @Post(':kbId/questions')
  addQuestion(@Param('kbId') kbId: string, @Body() body: QuestionInput) {
    return this.respond(() => this.service.addQuestion(kbId, body ?? {}));
  }

  @Put(':kbId/questions/:questionId')
  updateQuestion(
    @Param('kbId') kbId: string,
    @Param('questionId') questionId: string,
    @Body() body: QuestionInput,
  ) {
    return this.respond(() => this.service.updateQuestion(kbId, questionId, body ?? {}));
  }

  @Delete(':kbId/questions/:questionId')
  removeQuestion(@Param('kbId') kbId: string, @Param('questionId') questionId: string) {
    return this.respond(async () => {
      await this.service.removeQuestion(kbId, questionId);
      return { id: questionId };
    });
  }
}
