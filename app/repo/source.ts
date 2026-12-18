import { promises as fs } from 'fs';
import * as os from 'os';
import * as path from 'path';
import { RepoError } from './errors';

export type RepoSource =
  | {
      kind: 'github';
      owner: string;
      repo: string;
      url: string;
      cloneUrl: string;
    }
  | {
      kind: 'local';
      path: string;
    };

const GITHUB_OWNER = /^[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?$/;
const GITHUB_REPO = /^[A-Za-z0-9._-]+$/;
const GITHUB_HTTPS = /^https?:\/\/(?:www\.)?github\.com\/(.*)$/i;
const GITHUB_SSH = /^git@github\.com:(.*)$/i;

function githubSource(rest: string, original: string): RepoSource {
  const segments = rest.replace(/[?#].*$/, '').replace(/\/+$/, '').split('/');
  if (segments.length > 2) {
    throw new RepoError(
      'INVALID_INPUT',
      `只支持仓库根地址：${original}`,
    );
  }
  const owner = segments[0] ?? '';
  const repo = (segments[1] ?? '').replace(/\.git$/i, '');
  if (!GITHUB_OWNER.test(owner) || !GITHUB_REPO.test(repo)) {
    throw new RepoError('INVALID_INPUT', `不是有效的 GitHub 仓库地址：${original}`);
  }
  const url = `https://github.com/${owner}/${repo}`;
  return { kind: 'github', owner, repo, url, cloneUrl: `${url}.git` };
}

export async function parseRepoInput(input: string): Promise<RepoSource> {
  const value = input.trim();
  if (value === '') {
    throw new RepoError('INVALID_INPUT', '请输入 GitHub 仓库地址或本地目录路径。');
  }

  const https = GITHUB_HTTPS.exec(value);
  if (https) {
    return githubSource(https[1] ?? '', value);
  }
  const ssh = GITHUB_SSH.exec(value);
  if (ssh) {
    return githubSource(ssh[1] ?? '', value);
  }

  let resolved = value.startsWith('~') ? path.join(os.homedir(), value.slice(1)) : value;
  resolved = path.resolve(resolved);
  const stat = await fs.stat(resolved).catch(() => null);
  if (!stat?.isDirectory()) {
    throw new RepoError('INVALID_INPUT', '输入必须是 GitHub 地址，或一个已存在的本地目录。');
  }
  return { kind: 'local', path: resolved };
}

export function assertLocalPathAllowed(absPath: string, allowedRoots: string[]): void {
  if (allowedRoots.length === 0) {
    throw new RepoError(
      'ACCESS_DENIED',
      '本地项目分析未开启：请在配置的 allowedLocalRoots（或环境变量 EVAL_ALLOWED_LOCAL_ROOTS）里授权目录。',
    );
  }
  const normalized = path.resolve(absPath);
  const ok = allowedRoots.some((root) => {
    const r = path.resolve(root);
    return normalized === r || normalized.startsWith(r + path.sep);
  });
  if (!ok) {
    throw new RepoError('ACCESS_DENIED', `该路径不在已授权的目录下：${normalized}`);
  }
}