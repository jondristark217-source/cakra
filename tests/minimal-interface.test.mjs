import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');

test('primary navigation contains only Misi, Karya, and Studio', () => {
  const nav = html.match(/<nav class="bottom-nav"[^>]*>([\s\S]*?)<\/nav>/)?.[1] || '';
  const panels = [...nav.matchAll(/data-panel="([^"]+)"/g)].map(match => match[1]);
  assert.deepEqual(panels, ['mission', 'code', 'studio']);
  assert.match(nav, /Karya/);
  assert.match(html, /id="workspaceToPreview"/);
  assert.match(html, /id="previewToWorkspace"/);
  assert.ok(html.includes("const navPanel=name==='preview'?'code':name"));
});

test('the campus stays visually quiet until its controls are requested', () => {
  assert.match(html, /id="officeControlToggle"/);
  assert.ok(html.includes('#office3d:not(.show-controls) .campus-overlay{display:none!important}'));
  assert.ok(html.includes('#office3d.show-controls .campus-overlay{display:block}'));
  assert.ok(html.includes("$('officeControlToggle').addEventListener('click'"));
  assert.match(html, /id="campusMap"/);
  assert.match(html, /id="campusControlDock"/);
});

test('duplicate studio camera navigation is hidden while useful studio tabs remain', () => {
  assert.ok(html.includes('.studio-camera-nav{display:none!important}'));
  assert.match(html, /class="studio-tabs studio-glass"/);
  for (const tab of ['image', 'video', 'goal', 'lab']) {
    assert.match(html, new RegExp('data-studio-tab="' + tab + '"'));
  }
  assert.match(html, /id="studioLabRun"/);
});

test('the long menu uses compact collapsible sections without removing actions', () => {
  assert.match(html, /<details class="menu-group menu-accordion menu-shortcuts" open>/);
  assert.equal((html.match(/<details class="menu-group menu-accordion">/g) || []).length, 4);
  for (const action of ['portfolio', 'new-project', 'download-html', 'quality', 'fixlimit', 'prepare-release', 'zip', 'backup', 'lessons', 'agent-memory', 'terminal', 'import', 'rename', 'delete', 'nim', 'memory', 'theme']) {
    assert.match(html, new RegExp('data-action="' + action + '"'), action + ' remains available');
  }
  assert.ok(html.includes('.top-actions>*:not(#menuToggle){display:none!important}'));
});

test('the preview console is folded initially but its controls remain available', () => {
  assert.match(html, /class="console-dock collapsed" id="consoleDock"/);
  assert.match(html, /id="consoleToggle"/);
  assert.match(html, /id="collapseConsole"/);
});

test('mission, agent, safety, 3D, studio, editor, and release capabilities remain wired', () => {
  for (const id of ['missionInput', 'missionRun', 'agentSteps', 'coreOverview', 'coreSiasPanel', 'coreApprovalPanel', 'officeCanvas', 'campusMap', 'studioBrief', 'studioLabRun', 'fileTabs', 'codeInput', 'previewFrame', 'installBtn', 'scanBtn']) {
    assert.match(html, new RegExp('id="' + id + '"'), id + ' must remain in the app');
  }
  assert.match(html, /data-office-action="night"/);
  assert.match(html, /data-office-action="fullscreen"/);
  assert.match(html, /function officeAdaptQuality\(fps\)/);
  assert.match(html, /function coreSiasSafetyInvariant\(/);
});
