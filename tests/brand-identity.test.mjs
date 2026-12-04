import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const constitution = await readFile(new URL('../docs/qelvan-constitution.md', import.meta.url), 'utf8').catch(() => '');

test('QELVAN is the visible product identity across the workspace', () => {
  assert.match(html, /<title>QELVAN — Autonomous Intelligence Workspace<\/title>/);
  assert.match(html, /<div class="brand" aria-label="QELVAN">/);
  assert.match(html, /<span class="brand-name">QELVAN<\/span>/);
  assert.ok(html.includes('QELVAN · CENTRAL INTELLIGENCE'));
  assert.ok(html.includes('QELVAN · LIVING CAMPUS'));
  assert.ok(html.includes('QELVAN berbasis AI'), 'the user-facing accuracy notice must use the new identity');
});

test('the QELVAN Constitution defines durable mission and safety invariants', () => {
  assert.match(constitution, /Build intelligence that creates value/i);
  assert.match(constitution, /autonomy that earns trust/i);
  assert.match(constitution, /human approval/i);
  assert.match(constitution, /must not weaken safety/i);
  assert.match(constitution, /measurable outcomes/i);
});

test('the brand transition preserves legacy browser data and deployment contracts', () => {
  assert.ok(html.includes("TERM_KEY='cakra:term:v1'"), 'existing terminal history must remain addressable');
  assert.ok(html.includes("GW_KEY='cakra_gw'"), 'existing provider configuration must remain addressable');
  assert.ok(html.includes("format:'cakra-backup-v1'"), 'existing backup format must remain importable');
  assert.ok(html.includes("format:'memori-cakra'"), 'existing memory export format must remain stable');
  assert.ok(html.includes('CAKRA_RATE_LIMITER'), 'deployed Worker binding must remain backward compatible');
});
