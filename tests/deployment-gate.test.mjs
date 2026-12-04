import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const pages = await readFile(new URL('../.github/workflows/pages.yml', import.meta.url), 'utf8');
const validation = await readFile(new URL('../.github/workflows/validate-cakra.yml', import.meta.url), 'utf8');

test('Pages deployment is triggered only after the QELVAN validation workflow completes', () => {
  assert.match(pages, /workflow_run:/);
  assert.match(pages, /workflows:\s*\[\s*["']Validate QELVAN["']\s*\]/);
  assert.match(pages, /types:\s*\[\s*completed\s*\]/);
  assert.match(pages, /branches:\s*\[\s*["']main["']\s*\]/);
  assert.match(pages, /github\.event\.workflow_run\.conclusion\s*==\s*'success'/);
  assert.match(pages, /github\.event\.workflow_run\.head_branch\s*==\s*'main'/);
  assert.match(pages, /ref:\s*\$\{\{\s*github\.event\.workflow_run\.head_sha\s*\}\}/);
  assert.doesNotMatch(pages, /^\s*push:/m, 'direct push must not bypass validation');
});

test('the validation workflow runs against pushes to main', () => {
  assert.match(validation, /push:\s*\n\s*branches:\s*\[main,/);
  assert.match(validation, /node --test tests\/deployment-gate\.test\.mjs/);
});
