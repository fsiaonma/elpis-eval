import type { RagTargetConfig } from '../../domain/types';

/** `eval.defaultRagTarget` from config, or null when it is missing or incomplete. */
export function readDefaultRagTarget(configService: { get(path: string): unknown }): RagTargetConfig | null {
  const def =
    (configService.get('eval.defaultRagTarget') as RagTargetConfig | undefined) ??
    (configService.get('eval') as { defaultRagTarget?: RagTargetConfig } | undefined)?.defaultRagTarget;
  if (def?.baseUrl && def.knowledgeBaseId && def.apiKey) {
    return def;
  }
  return null;
}
