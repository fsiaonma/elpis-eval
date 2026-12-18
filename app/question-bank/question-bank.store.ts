import { promises as fs } from 'fs';
import * as path from 'path';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@fsiaonma/elpis/nest';
import type { QuestionBank } from './types';

/**
 * JSON-file storage for question banks, one directory per knowledge base:
 * `question-banks/<kb>/bank.json` plus the extracted text of each uploaded document.
 */
@Injectable()
export class QuestionBankStore {
  private readonly root: string;
  /** Tail of the pending write chain per bank, so concurrent updates never interleave. */
  private readonly locks = new Map<string, Promise<unknown>>();

  constructor(configService: ConfigService) {
    const evalCfg = (configService.get('eval') ?? {}) as { dataDir?: string };
    this.root = path.join(evalCfg.dataDir ?? './data', 'question-banks');
  }

  private dir(knowledgeBaseId: string): string {
    return path.join(this.root, knowledgeBaseId.replace(/[^A-Za-z0-9_-]/g, '_'));
  }

  private textPath(knowledgeBaseId: string, documentId: string): string {
    return path.join(this.dir(knowledgeBaseId), 'docs', `${documentId}.txt`);
  }

  async get(knowledgeBaseId: string): Promise<QuestionBank> {
    const text = await fs.readFile(path.join(this.dir(knowledgeBaseId), 'bank.json'), 'utf8').catch(() => null);
    if (text) {
      try {
        return JSON.parse(text) as QuestionBank;
      } catch {
        // Fall through to an empty bank rather than failing every request.
      }
    }
    return { knowledgeBaseId, documents: [], questions: [], updatedAt: new Date().toISOString() };
  }

  /** Read-modify-write under the bank's lock; `mutate` edits the bank in place. */
  async update(knowledgeBaseId: string, mutate: (bank: QuestionBank) => void): Promise<QuestionBank> {
    const previous = this.locks.get(knowledgeBaseId) ?? Promise.resolve();
    const next = previous
      .catch(() => undefined)
      .then(async () => {
        const bank = await this.get(knowledgeBaseId);
        mutate(bank);
        bank.updatedAt = new Date().toISOString();
        const dir = this.dir(knowledgeBaseId);
        await fs.mkdir(dir, { recursive: true });
        await fs.writeFile(path.join(dir, 'bank.json'), JSON.stringify(bank, null, 2), 'utf8');
        return bank;
      });
    this.locks.set(knowledgeBaseId, next);
    return next;
  }

  async saveDocumentText(knowledgeBaseId: string, documentId: string, text: string): Promise<void> {
    const file = this.textPath(knowledgeBaseId, documentId);
    await fs.mkdir(path.dirname(file), { recursive: true });
    await fs.writeFile(file, text, 'utf8');
  }

  async readDocumentText(knowledgeBaseId: string, documentId: string): Promise<string> {
    return fs.readFile(this.textPath(knowledgeBaseId, documentId), 'utf8').catch(() => '');
  }

  /** Deletes the bank and its document texts. */
  async remove(knowledgeBaseId: string): Promise<void> {
    await fs.rm(this.dir(knowledgeBaseId), { recursive: true, force: true });
  }

  async deleteDocumentText(knowledgeBaseId: string, documentId: string): Promise<void> {
    await fs.rm(this.textPath(knowledgeBaseId, documentId), { force: true });
  }
}
