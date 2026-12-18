import { URL } from 'url';
import { RepoError } from '../repo/errors';

const BLOCKED_HOSTS = new Set([
  'localhost',
  '127.0.0.1',
  '0.0.0.0',
  '::1',
  'metadata.google.internal',
]);

/** SSRF guard for user-supplied API base URLs (allows localhost only when explicitly testing). */
export function assertSafeHttpUrl(raw: string, options: { allowPrivate?: boolean } = {}): string {
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    throw new RepoError('INVALID_INPUT', `URL 格式不正确：${raw}`);
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new RepoError('INVALID_INPUT', '只支持 http 和 https 地址。');
  }
  const host = parsed.hostname.toLowerCase();
  if (!options.allowPrivate) {
    if (BLOCKED_HOSTS.has(host) || host.endsWith('.internal')) {
      throw new RepoError('ACCESS_DENIED', 'API 目标不允许使用本机或云元数据地址。');
    }
    if (/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host)) {
      throw new RepoError('ACCESS_DENIED', 'API 目标不允许使用内网地址。');
    }
  }
  return parsed.toString().replace(/\/$/, '');
}

export function redactSecrets(text: string): string {
  return text
    .replace(/sk-[A-Za-z0-9_-]{8,}/g, 'sk-***')
    .replace(/(api[_-]?key["'=:\s]+)[^\s"']+/gi, '$1***')
    .replace(/(Bearer\s+)[^\s]+/gi, '$1***');
}