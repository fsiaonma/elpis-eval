import { createHash } from 'crypto';
import { promises as fs } from 'fs';
import * as path from 'path';

const SKIP_DIRS = new Set([
  'node_modules',
  '.git',
  'dist',
  'build',
  '.next',
  'coverage',
  '.turbo',
  'vendor',
  '__pycache__',
]);

const TEXT_EXT = new Set([
  '.ts',
  '.tsx',
  '.js',
  '.jsx',
  '.mjs',
  '.cjs',
  '.vue',
  '.json',
  '.md',
  '.yaml',
  '.yml',
  '.toml',
  '.py',
  '.go',
  '.java',
  '.rs',
  '.sql',
  '.env.example',
  '.gitignore',
]);

export interface WorkspaceLimits {
  maxFiles: number;
  maxFileBytes: number;
  maxTotalBytes: number;
}

export interface WorkspaceFile {
  relativePath: string;
  size: number;
}

export class WorkspaceReader {
  readonly root: string;
  private readonly limits: WorkspaceLimits;
  files: WorkspaceFile[] = [];
  totalBytes = 0;

  constructor(root: string, limits: WorkspaceLimits) {
    this.root = root;
    this.limits = limits;
  }

  async scan(): Promise<void> {
    this.files = [];
    this.totalBytes = 0;
    await this.walk('', 0);
  }

  private async walk(rel: string, depth: number): Promise<void> {
    if (this.files.length >= this.limits.maxFiles) {
      return;
    }
    const abs = path.join(this.root, rel);
    const entries = await fs.readdir(abs, { withFileTypes: true });
    for (const entry of entries) {
      if (this.files.length >= this.limits.maxFiles) {
        return;
      }
      const name = entry.name;
      const childRel = rel ? path.join(rel, name) : name;
      if (entry.isDirectory()) {
        if (SKIP_DIRS.has(name) || name.startsWith('.') && name !== '.github') {
          continue;
        }
        if (depth > 12) {
          continue;
        }
        await this.walk(childRel, depth + 1);
        continue;
      }
      if (!entry.isFile()) {
        continue;
      }
      const ext = path.extname(name).toLowerCase();
      if (!TEXT_EXT.has(ext) && !name.endsWith('Dockerfile') && name !== 'package.json') {
        continue;
      }
      const stat = await fs.stat(path.join(this.root, childRel));
      if (stat.size > this.limits.maxFileBytes) {
        continue;
      }
      if (this.totalBytes + stat.size > this.limits.maxTotalBytes) {
        return;
      }
      this.files.push({ relativePath: childRel.replace(/\\/g, '/'), size: stat.size });
      this.totalBytes += stat.size;
    }
  }

  async readText(relativePath: string, maxBytes = 256_000): Promise<string | null> {
    const abs = path.join(this.root, relativePath);
    const stat = await fs.stat(abs).catch(() => null);
    if (!stat?.isFile() || stat.size > maxBytes) {
      return null;
    }
    return fs.readFile(abs, 'utf8');
  }

  async readJson<T>(relativePath: string): Promise<T | null> {
    const text = await this.readText(relativePath);
    if (!text) {
      return null;
    }
    try {
      return JSON.parse(text) as T;
    } catch {
      return null;
    }
  }

  findFiles(pattern: RegExp): string[] {
    return this.files.map((f) => f.relativePath).filter((p) => pattern.test(p));
  }

  fingerprint(): string {
    const h = createHash('sha256');
    for (const f of this.files.sort((a, b) => a.relativePath.localeCompare(b.relativePath))) {
      h.update(f.relativePath);
      h.update(String(f.size));
    }
    return h.digest('hex').slice(0, 12);
  }
}