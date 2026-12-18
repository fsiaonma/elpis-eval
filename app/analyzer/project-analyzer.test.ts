import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as path from 'path';
import { analyzeWorkspace } from './project-analyzer';
import { WorkspaceReader } from '../repo/workspace-reader';

test('analyzeWorkspace detects Elpis + Vue mini fixture', async () => {
  const root = path.join(process.cwd(), 'benchmarks/repo-vue-mini');
  const reader = new WorkspaceReader(root, {
    maxFiles: 500,
    maxFileBytes: 512_000,
    maxTotalBytes: 5_000_000,
  });
  await reader.scan();
  const profile = await analyzeWorkspace(reader, 'vue-admin-mini');

  assert.ok(profile.frameworks.includes('Elpis Framework'));
  assert.ok(profile.dependencies.includes('@fsiaonma/elpis'));
  assert.ok(profile.evaluationOpportunities.includes('artifact'));
});