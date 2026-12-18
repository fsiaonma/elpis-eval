import { promises as fs } from 'fs';
import * as path from 'path';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@fsiaonma/elpis/nest';
import { listJsonNames, readJsonFile, writeJsonFile } from './json-files';
import type { KnowledgeBaseConfig } from './types';

/** Knowledge base configs, one JSON file each: `<dataDir>/knowledge-bases/<id>.json`. */
@Injectable()
export class KnowledgeBaseStore {
  private readonly root: string;

  constructor(configService: ConfigService) {
    const evalCfg = (configService.get('eval') ?? {}) as { dataDir?: string };
    this.root = path.join(evalCfg.dataDir ?? './data', 'knowledge-bases');
  }

  private file(id: string): string {
    return path.join(this.root, `${id.replace(/[^A-Za-z0-9_-]/g, '_')}.json`);
  }

  /** Oldest first, so cards keep their position as new ones are added. */
  async list(): Promise<KnowledgeBaseConfig[]> {
    const all: KnowledgeBaseConfig[] = [];
    for (const id of await listJsonNames(this.root)) {
      const kb = await this.get(id);
      if (kb) all.push(kb);
    }
    return all.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }

  get(id: string): Promise<KnowledgeBaseConfig | null> {
    return readJsonFile<KnowledgeBaseConfig>(this.file(id));
  }

  save(kb: KnowledgeBaseConfig): Promise<void> {
    return writeJsonFile(this.file(kb.id), kb);
  }

  async remove(id: string): Promise<void> {
    await fs.rm(this.file(id), { force: true });
  }
}
