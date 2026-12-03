import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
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


test('HTML syntax highlighting never re-tokenizes its generated span markup', () => {
  const match = html.match(/function syntaxHTML\\(source,file\\)\\{[\\s\\S]*?\\n\\}/);
  assert.ok(match, 'syntaxHTML must exist');
  const context = { esc: value => String(value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char])) };
  vm.runInNewContext(match[0] + ';globalThis.highlight = syntaxHTML;', context);
  const rendered = context.highlight('<!doctype html>\\n<html lang="id" class="app">\\n</html>', 'index.html');
  assert.match(rendered, /&lt;<span class="tok-tag">html<\\/span>/);
  assert.match(rendered, /<span class="tok-property">lang<\\/span>=<span class="tok-string">"id"<\\/span>/);
  assert.doesNotMatch(rendered, /<span\\s+<span/);
});

test('JavaScript and CSS syntax highlighting never corrupts generated markup', () => {
  const match = html.match(/function syntaxHTML\\(source,file\\)\\{[\\s\\S]*?\\n\\}/);
  assert.ok(match, 'syntaxHTML must exist');
  const context = { esc: value => String(value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char])) };
  vm.runInNewContext(match[0] + ';globalThis.highlight = syntaxHTML;', context);
  for (const [file, source] of [
    ['app.js', 'function greet() { return "hello"; }'],
    ['style.css', '.app { color: red; content: "hello"; }']
  ]) {
    const rendered = context.highlight(source, file);
    assert.doesNotMatch(rendered, /<span\\s+<span/, file + ' generated syntax markup must remain valid');
    assert.match(rendered, /tok-string/, file + ' string highlighting should remain available');
  }
});

test('project name is not duplicated in the compact header and remains renameable from the menu', () => {
  assert.ok(html.includes('.project-name{display:none!important}'), 'the inline duplicate project-name input should be visually removed');
  assert.match(html, /function showRenameProject\\(/);
  assert.ok(html.includes("if(action==='rename'){showRenameProject();return}"));
  assert.ok(html.includes("if(kind==='rename')"));
});
