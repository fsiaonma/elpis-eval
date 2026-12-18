export class RepoError extends Error {
  readonly code:
    | 'INVALID_INPUT'
    | 'NOT_FOUND'
    | 'ACCESS_DENIED'
    | 'CLONE_FAILED'
    | 'TIMEOUT';

  constructor(code: RepoError['code'], message: string) {
    super(message);
    this.name = 'RepoError';
    this.code = code;
  }
}