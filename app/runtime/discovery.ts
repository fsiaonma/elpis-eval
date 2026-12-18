import type { ProjectProfile, RuntimeEnvironment, RuntimeStatus } from '../domain/types';

export function discoverRuntime(profile: ProjectProfile, options: {
  sandboxEnabled: boolean;
  hasApiTarget: boolean;
  modelKeyConfigured: boolean;
}): RuntimeEnvironment {
  const discovery: string[] = [];
  const missingConfiguration: string[] = [];

  if (profile.runtimeEntry.length) {
    discovery.push(`Entry points: ${profile.runtimeEntry.slice(0, 3).join('; ')}`);
  }
  if (profile.apiEndpoints.length) {
    discovery.push(`${profile.apiEndpoints.length} HTTP route(s) detected in controllers`);
  }
  if (profile.dependencies.includes('@fsiaonma/elpis')) {
    discovery.push('Elpis serverStart / Nest module pattern');
  }

  let status: RuntimeStatus = 'static_analysis_only';

  if (options.hasApiTarget) {
    status = options.modelKeyConfigured ? 'ready' : 'needs_configuration';
    if (!options.modelKeyConfigured) {
      missingConfiguration.push('API target or model API key');
    }
  } else if (profile.runtimeEntry.length && options.sandboxEnabled) {
    status = 'needs_configuration';
    missingConfiguration.push('Sandbox execution requires explicit user authorization and environment variables');
  } else {
    missingConfiguration.push('No API target configured; only static analysis and artifact checks will run');
  }

  return {
    status,
    discovery,
    missingConfiguration,
    entryPoints: profile.runtimeEntry,
    sandboxAvailable: options.sandboxEnabled,
  };
}