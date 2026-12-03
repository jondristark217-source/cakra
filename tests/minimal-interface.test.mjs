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
  const match = html.match(/function syntaxHTML\(source,file\)\{[\s\S]*?\n\}/);
  assert.ok(match, 'syntaxHTML must exist');
  const context = { esc: value => String(value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char])) };
  vm.runInNewContext(match[0] + ';globalThis.highlight = syntaxHTML;', context);
  const rendered = context.highlight('<!doctype html>\n<html lang="id" class="app">\n</html>', 'index.html');
  assert.match(rendered, /&lt;<span class="tok-tag">html<\/span>/);
  assert.match(rendered, /<span class="tok-property">lang<\/span>=<span class="tok-string">&quot;id&quot;<\/span>/);
  assert.doesNotMatch(rendered, /<span\s+<span/);
});

test('JavaScript and CSS syntax highlighting never corrupts generated markup', () => {
  const match = html.match(/function syntaxHTML\(source,file\)\{[\s\S]*?\n\}/);
  assert.ok(match, 'syntaxHTML must exist');
  const context = { esc: value => String(value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char])) };
  vm.runInNewContext(match[0] + ';globalThis.highlight = syntaxHTML;', context);
  for (const [file, source] of [
    ['app.js', 'function greet() { return "hello"; }'],
    ['style.css', '.app { color: red; content: "hello"; }']
  ]) {
    const rendered = context.highlight(source, file);
    assert.doesNotMatch(rendered, /<span\s+<span/, file + ' generated syntax markup must remain valid');
    assert.match(rendered, /tok-string/, file + ' string highlighting should remain available');
  }
});

test('project name is not duplicated in the compact header and remains renameable from the menu', () => {
  assert.ok(html.includes('.project-name{display:none!important}'), 'the inline duplicate project-name input should be visually removed');
  assert.match(html, /function showRenameProject\(/);
  assert.ok(html.includes("if(action==='rename'){showRenameProject();return}"));
  assert.ok(html.includes("if(kind==='rename')"));
});


test('non-Cakra JSON imports are rejected instead of replacing the workspace', () => {
  const match = html.match(/function isCakraBackup\(raw\)\{[\s\S]*?\n\}/);
  assert.ok(match, 'isCakraBackup must validate backup structure before import');
  const context = {};
  vm.runInNewContext(match[0] + ';globalThis.validateBackup = isCakraBackup;', context);

  assert.equal(context.validateBackup({
    format: 'cakra-backup-v1',
    projects: { 'p-valid': { name: 'Valid', files: { 'index.html': '<!doctype html>' } } }
  }), true);
  assert.equal(context.validateBackup({
    projects: { 'legacy-project': { name: 'Legacy', files: {} } }
  }), true, 'legacy backups without a format marker remain importable');
  assert.equal(context.validateBackup({ format: 'memori-cakra', profile: {}, userMemory: [] }), false);
  assert.equal(context.validateBackup({ unrelated: true }), false);
  assert.equal(context.validateBackup({ projects: [] }), false);
  assert.equal(context.validateBackup({ projects: {} }), false);
  assert.ok(html.includes('if(!isCakraBackup(raw))'), 'importFile must reject invalid backup data before replacing S');
});

test('project IDs inherited from Object.prototype cannot become the active project', () => {
  const match = html.match(/function normalizeState\(raw\)\{[^\n]*\}/);
  assert.ok(match, 'normalizeState must exist');
  const context = {
    starter: { 'index.html': '<!doctype html>' },
    defaultState: () => ({
      cur: 'fallback-project',
      projects: {
        'fallback-project': {
          name: 'Fallback',
          files: { 'index.html': '<!doctype html>', '../escape.js': 'bad', 'folder/file.js': 'bad', 'invalid.txt': 7 },
          chat: [], versions: [], meta: {}, spec: '', tests: []
        }
      }
    })
  };
  vm.runInNewContext(match[0] + ';globalThis.normalize = normalizeState;', context);

  for (const inheritedId of ['toString', 'hasOwnProperty', 'valueOf', '__defineGetter__']) {
    const restored = context.normalize({
      cur: inheritedId,
      projects: {
        'safe-project': { name: 'Safe', files: { 'index.html': '<!doctype html>' } }
      }
    });
    assert.equal(restored.cur, 'safe-project', inheritedId + ' must not resolve through Object.prototype');
  }

  const damaged = context.normalize({
    cur: 'safe-project',
    projects: {
      'safe-project': {
        name: 'Safe',
        files: { 'index.html': '<!doctype html>', '../escape.js': 'bad', 'folder/file.js': 'bad', 'invalid.txt': 7 },
        chat: [null, 'invalid'],
        versions: [null, 'invalid'],
        meta: [],
        spec: '',
        tests: []
      }
    },
    lessons: null,
    skills: [null, { agent: 'bad', name: 7, description: null, content: {} }]
  });
  assert.deepEqual(JSON.parse(JSON.stringify(damaged.lessons)), [], 'invalid lesson history must be reset');
  assert.deepEqual(JSON.parse(JSON.stringify(damaged.skills)), [], 'invalid skill records must be discarded');
  assert.deepEqual(JSON.parse(JSON.stringify(damaged.projects['safe-project'].chat)), [], 'invalid chat records must be discarded');
  assert.deepEqual(JSON.parse(JSON.stringify(damaged.projects['safe-project'].versions)), [], 'invalid snapshots must be discarded');
  assert.deepEqual(JSON.parse(JSON.stringify(damaged.projects['safe-project'].meta)), {}, 'metadata must be a plain record');
  assert.deepEqual(JSON.parse(JSON.stringify(damaged.projects['safe-project'].files)), { 'index.html': '<!doctype html>' }, 'unsafe file paths and non-text file contents must be discarded');
});


test('memory fallbacks shadow stale browser storage after failed writes and removals', () => {
  const names = ['storeGet', 'storeSet', 'storeRemove', 'sessionGet', 'sessionSet', 'sessionRemove'];
  const helpers = names.map(name => {
    const match = html.match(new RegExp('function ' + name + '\\([^)]*\\)\\{[^\\n]*\\}'));
    assert.ok(match, name + ' must exist');
    return match[0];
  });
  const persisted = new Map([['app', 'old'], ['session', 'old-session']]);
  const context = {
    memStore: new Map(),
    sessionMemStore: new Map(),
    localStorage: {
      getItem: key => persisted.has(key) ? persisted.get(key) : null,
      setItem: () => { throw new Error('quota exceeded'); },
      removeItem: () => { throw new Error('storage blocked'); }
    },
    sessionStorage: {
      getItem: key => persisted.has(key) ? persisted.get(key) : null,
      setItem: () => { throw new Error('quota exceeded'); },
      removeItem: () => { throw new Error('storage blocked'); }
    }
  };
  vm.runInNewContext(helpers.join('\n') + ';globalThis.storageApi = {' + names.join(',') + '};', context);

  assert.equal(context.storageApi.storeSet('app', 'new'), false);
  assert.equal(context.storageApi.storeGet('app'), 'new', 'pending memory value must shadow stale localStorage');
  context.storageApi.storeRemove('app');
  assert.equal(context.storageApi.storeGet('app'), null, 'failed removal must leave an in-memory tombstone');

  assert.equal(context.storageApi.sessionSet('session', 'new-session'), false);
  assert.equal(context.storageApi.sessionGet('session'), 'new-session', 'pending memory value must shadow stale sessionStorage');
  context.storageApi.sessionRemove('session');
  assert.equal(context.storageApi.sessionGet('session'), null, 'failed session removal must leave an in-memory tombstone');
});


test('menu accessibility and core navigation are resilient to optional initializer failures', () => {
  assert.match(html, /id="menuToggle"[^>]*aria-controls="mainMenu"[^>]*aria-haspopup="menu"/);
  assert.match(html, /id="mainMenu"[^>]*aria-hidden="true"/);
  assert.match(html, /function setMainMenuOpen\(open\)/);
  assert.match(html, /function runOptionalInitializer\(name,initialize,recover\)/);
  const navBinding = html.indexOf("document.querySelectorAll('.nav-btn').forEach");
  const optionalInit = html.indexOf("runOptionalInitializer('Tampilan misi'");
  assert.ok(navBinding >= 0 && optionalInit > navBinding, 'core navigation must bind before optional feature boot');
  for (const label of ['Tampilan misi', 'Pipeline agen', 'Terminal agen', 'Studio kreatif']) {
    assert.ok(html.includes("runOptionalInitializer('" + label + "'"), label + ' must be isolated');
  }
});

test('menu expanded state stays synchronized with its visible and accessible state', () => {
  const match = html.match(/function setMainMenuOpen\(open\)\{[^\n]*\}/);
  assert.ok(match, 'setMainMenuOpen must exist as a small state helper');
  const nodes = {
    menu: {
      open: false, attributes: {},
      classList: { toggle(name, enabled) { nodes.menu.open = enabled; }, contains() { return nodes.menu.open; } },
      setAttribute(name, value) { this.attributes[name] = value; }
    },
    toggle: { attributes: {}, setAttribute(name, value) { this.attributes[name] = value; } }
  };
  const context = { $: id => id === 'mainMenu' ? nodes.menu : nodes.toggle };
  vm.runInNewContext(match[0] + ';globalThis.setMenu = setMainMenuOpen;', context);
  assert.equal(context.setMenu(true), true);
  assert.equal(nodes.menu.open, true);
  assert.equal(nodes.menu.attributes['aria-hidden'], 'false');
  assert.equal(nodes.toggle.attributes['aria-expanded'], 'true');
  assert.equal(nodes.toggle.attributes['aria-label'], 'Tutup menu');
  assert.equal(context.setMenu(false), false);
  assert.equal(nodes.menu.open, false);
  assert.equal(nodes.menu.attributes['aria-hidden'], 'true');
  assert.equal(nodes.toggle.attributes['aria-expanded'], 'false');
  assert.equal(nodes.toggle.attributes['aria-label'], 'Buka menu');
});

test('project selection recovers when saved project state is empty or has a stale active ID', () => {
  const match = html.match(/function ensureProjectSelection\(\)\{[^\n]*\}/);
  assert.ok(match, 'ensureProjectSelection must exist');
  const context = {
    S: { projects: {}, cur: 'missing' },
    starter: { 'index.html': '<!doctype html>' },
    makeProject: () => ({ id: 'recovered', project: { name: 'Recovered', files: {} } })
  };
  vm.runInNewContext(match[0] + ';globalThis.ensure = ensureProjectSelection;', context);
  context.ensure();
  assert.equal(context.S.cur, 'recovered');
  assert.equal(context.S.projects.recovered.name, 'Recovered');
  context.S.projects.second = { name: 'Second', files: {} };
  context.S.cur = 'stale';
  context.ensure();
  assert.equal(context.S.cur, 'recovered');
  assert.match(html, /function renderProjectControls\(\)\{ensureProjectSelection\(\);/);
});


test('boot isolates project rendering and accessibility enhancements from app startup', () => {
  assert.match(html, /runOptionalInitializer\('Pemilih proyek',renderProjectControls/);
  assert.match(html, /runOptionalInitializer\('Boot aplikasi',init/);
  assert.match(html, /runOptionalInitializer\('Observer ikon'/);
  assert.match(html, /runOptionalInitializer\('Editor',loadEditor/);
  assert.match(html, /runOptionalInitializer\('Preview',reloadPreview/);
});


test('project repair fills empty names and missing starter files in persisted projects', () => {
  const match = html.match(/function ensureProjectSelection\(\)\{[^\n]*\}/);
  assert.ok(match, 'ensureProjectSelection must exist');
  const context = {
    S: { projects: { p1: { name: '  ', files: {} } }, cur: 'p1' },
    makeProject: () => ({ id: 'fallback', project: { name: 'Proyek 1', files: { 'index.html': 'starter' } } }),
    starter: { 'index.html': 'starter' }
  };
  vm.runInNewContext(match[0] + ';globalThis.ensure = ensureProjectSelection;', context);
  context.ensure();
  assert.equal(context.S.projects.p1.name, 'Proyek 1');
  assert.equal(context.S.projects.p1.files['index.html'], 'starter');
  assert.ok(Array.isArray(context.S.projects.p1.versions));
  assert.ok(context.S.projects.p1.meta && typeof context.S.projects.p1.meta === 'object');
});
