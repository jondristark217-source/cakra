import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';

const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');

test('renders a named Living Campus HUD with accessible zone controls', () => {
  assert.match(html, /id="campusOverlay"/);
  assert.match(html, /id="campusStatusText"/);
  assert.match(html, /data-office-focus="office"/);
  assert.match(html, /data-office-focus="image"/);
  assert.match(html, /data-office-focus="video"/);
  assert.match(html, /data-office-focus="goal"/);
  assert.match(html, /data-office-focus="lab"/);
  assert.match(html, /aria-label="Jelajahi kampus Cakra"/);
});

test('keeps all six primary agents and gives each an on-campus station', () => {
  const block = html.match(/const OFFICE_PEOPLE=\[([\s\S]*?)\];/);
  assert.ok(block, 'OFFICE_PEOPLE catalog must exist');
  const keys = [...block[1].matchAll(/key:'([^']+)'/g)].map(match => match[1]);
  assert.deepEqual(keys, ['architect', 'builder', 'tester', 'guardian', 'release', 'report']);
  assert.match(html, /function officeBuildAgentHubs\(/);
  assert.match(html, /function officeBuildAgentHub\(/);
});

test('builds a central campus core, agent hubs, and a visible surrounding studio campus', () => {
  assert.match(html, /function officeBuildCampusCore\(/);
  assert.match(html, /function officeBuildAgentHubs\(/);
  assert.match(html, /function officeBuildStudioCampus\(/);
  assert.match(html, /CAKRA · LIVING CAMPUS/);
});

test('supports focus targets for the campus, all six agents, and four studio districts', () => {
  const match = html.match(/function officeFocus\(which='office'\)\{([\s\S]*?)\n\}/);
  assert.ok(match, 'officeFocus must exist');
  for (const key of ['office', 'architect', 'builder', 'tester', 'guardian', 'release', 'report', 'image', 'video', 'goal', 'lab']) {
    assert.ok(match[1].includes(key), `missing focus target: ${key}`);
  }
});

test('selects a GPU budget and caps renderer pixel ratio for mobile devices', () => {
  assert.match(html, /function officeQualityTier\(/);
  assert.match(html, /pixelRatio:\s*Math\.min\(dpr,lowPower\?1\.15:1\.65\)/);
  assert.match(html, /fpsLimit:[^,}]*30/);
  assert.match(html, /office\.quality=officeQualityTier\(\)/);
  assert.match(html, /office\.renderer\.setPixelRatio\(office\.quality\.pixelRatio\)/);
});

test('keeps the scene responsive and throttles low-power animation without removing interactions', () => {
  assert.match(html, /function officeResize\(/);
  assert.match(html, /function officeAnimate\(/);
  assert.match(html, /office\.quality(?:\?\.|\.)fpsLimit/);
  assert.match(html, /new THREE\.Raycaster\(\)/);
  assert.match(html, /office\.radius=Math\.max\(7,Math\.min\(50/);
});

test('preserves the WebGL fallback for devices without a working 3D context', () => {
  assert.ok(html.includes("function officeFallbackBuild(reason='Mode visual alternatif aktif.',options={})"));
  assert.match(html, /function officeHasWebGL\(/);
  assert.match(html, /WebGL tidak tersedia di browser\/perangkat ini/);
  assert.match(html, /id='office2dFallback'/);
});

test('provides an interactive campus mini-map and camera toolbar', () => {
  assert.match(html, /id="campusMap"/);
  for (const agent of ['architect', 'builder', 'tester', 'guardian', 'release', 'report']) {
    assert.match(html, new RegExp('data-office-focus="' + agent + '"'));
  }
  for (const action of ['home', 'orbit', 'zoom-in', 'zoom-out', 'focus', 'fullscreen', 'night']) {
    assert.match(html, new RegExp('data-office-action="' + action + '"'));
  }
  assert.match(html, /function officeSetNightMode\(/);
  assert.match(html, /office\.autoRotate/);
  assert.match(html, /office\.night/);
});


test('studio focus frames the whole building instead of clipping it against the viewport', () => {
  const start = html.indexOf("function officeFocus(which='office'){");
  const end = html.indexOf('\nfunction officeThemePalette(', start);
  assert.ok(start >= 0 && end > start, 'officeFocus must exist');
  const functionSource = html.slice(start, end);
  const context = {
    office: { quality: { mobile: false }, target: { set(x, y, z) { this.value = [x, y, z]; } } },
    OFFICE_PEOPLE: [],
    document: { querySelectorAll: () => [] },
    $: () => ({ textContent: '' })
  };
  vm.runInNewContext(functionSource + ';globalThis.focus = officeFocus;', context);
  context.focus('image');
  assert.ok(context.office.radius >= 15, 'desktop Studio camera should keep enough distance to frame the building');
  assert.ok(context.office.target.value[1] >= 0.9, 'Studio camera should target the building center, not the floor');
});

test('mobile studio focus also keeps the building inside the camera frame', () => {
  const start = html.indexOf("function officeFocus(which='office'){");
  const end = html.indexOf('\nfunction officeThemePalette(', start);
  assert.ok(start >= 0 && end > start, 'officeFocus must exist');
  const functionSource = html.slice(start, end);
  const context = {
    office: { quality: { mobile: true }, target: { set(x, y, z) { this.value = [x, y, z]; } } },
    OFFICE_PEOPLE: [],
    document: { querySelectorAll: () => [] },
    $: () => ({ textContent: '' })
  };
  vm.runInNewContext(functionSource + ';globalThis.focus = officeFocus;', context);
  context.focus('video');
  assert.ok(context.office.radius >= 14, 'mobile Studio camera should avoid an extreme close-up');
  assert.ok(context.office.target.value[1] >= 0.9);
});


test('Three.js CDN loading has one bounded deadline and always reaches the visual fallback', () => {
  const start = html.indexOf('function officeLoadThree(');
  const end = html.indexOf('\nfunction officeInit(', start);
  assert.ok(start >= 0 && end > start, 'officeLoadThree must exist');
  const source = html.slice(start, end);
  let clock = 1000;
  const timers = [];
  const scripts = [];
  const fallbacks = [];
  const context = {
    office: { loading: true },
    Date: { now: () => clock },
    document: {
      createElement: () => ({ dataset: {}, remove() { this.removed = true; } }),
      head: { append(script) { scripts.push(script); } }
    },
    setTimeout(callback, ms) { timers.push({ callback, ms }); return timers.length - 1; },
    clearTimeout() {},
    officeBuild() { assert.fail('the 3D build must not run when all CDN requests time out'); },
    officeFallbackBuild(reason) { fallbacks.push(reason); }
  };
  vm.runInNewContext(source + ';globalThis.loadThree = officeLoadThree;', context);
  context.loadThree(['https://cdn-a.invalid/three.js', 'https://cdn-b.invalid/three.js', 'https://cdn-c.invalid/three.js']);
  assert.equal(scripts.length, 1);
  let elapsed = 0;
  let timerIndex = 0;
  while (!fallbacks.length && timerIndex < 4) {
    const timer = timers[timerIndex++];
    assert.ok(timer, 'every CDN attempt must have a bounded timeout');
    assert.ok(timer.ms <= 3500, 'a single CDN attempt must not block startup for more than 3.5 seconds');
    elapsed += timer.ms;
    clock = 1000 + elapsed;
    timer.callback();
  }
  assert.equal(scripts.length, 3, 'all configured CDN sources should be attempted');
  assert.equal(fallbacks.length, 1, 'all timed-out CDN sources must yield one compatibility fallback');
  assert.ok(elapsed <= 9000, 'the total 3D bootstrap deadline must not exceed nine seconds');
  assert.match(fallbacks[0], /Three\.js/i);
  assert.match(html, /id="officeLoading"[^>]*role="status"[^>]*aria-live="polite"/);
});


test('shows an immediate 2D campus while the optional 3D renderer loads', () => {
  assert.ok(html.includes("function officeFallbackBuild(reason='Mode visual alternatif aktif.',options={})"));
  assert.match(html, /const final=options\.final!==false/);
  assert.match(html, /office\.started=final;office\.loading=!final/);
  const start = html.indexOf('function officeInit(){');
  const end = html.indexOf('\nfunction officeBuild(', start);
  assert.ok(start >= 0 && end > start, 'officeInit must exist');
  const source = html.slice(start, end);
  assert.match(source, /officeFallbackBuild\('Menyiapkan tampilan 3D…',\{final:false\}\)/);
  assert.doesNotMatch(source, /requestAnimationFrame/, 'loading a third-party renderer must not depend on a foreground animation frame');
});

test('background tabs can start the campus fallback without running the animation loop', () => {
  const start = html.indexOf('function officeVisibility(){');
  const end = html.indexOf('\n', start);
  assert.ok(start >= 0 && end > start, 'officeVisibility must exist');
  const source = html.slice(start, end);
  const initAt = source.indexOf('officeInit()');
  const hiddenAt = source.indexOf('document.hidden');
  assert.ok(initAt >= 0 && hiddenAt > initAt, 'initialize before the hidden-document animation guard');
  assert.match(source, /if\(document\.hidden\)/);
});


test('initializes the campus while the document is backgrounded, but pauses animation', () => {
  const match = html.match(/function officeVisibility\(\)\{[^\n]*\}/);
  assert.ok(match, 'officeVisibility must exist');
  let initialized = 0, cancelled = 0;
  const nodes = {
    'panel-mission': { classList: { contains: name => name === 'active' } },
    'panel-studio': { classList: { contains: () => false } },
    office3d: { classList: { contains: () => false } }
  };
  const context = {
    office: { fallback: false, started: false, loading: false, raf: 42 },
    document: { hidden: true },
    $: id => nodes[id],
    officeInit() { initialized++; },
    officeResize() { assert.fail('backgrounded campus must not resize/render'); },
    officeAnimate() { assert.fail('backgrounded campus must not animate'); },
    cancelAnimationFrame(id) { assert.equal(id, 42); cancelled++; }
  };
  vm.runInNewContext(match[0] + ';globalThis.visibility = officeVisibility;', context);
  context.visibility();
  assert.equal(initialized, 1, 'campus initialization must not depend on foreground visibility');
  assert.equal(cancelled, 1, 'animation must pause while the document is hidden');
  assert.equal(context.office.raf, 0);
});


test('starts the 3D loader without waiting for a foreground animation frame', () => {
  const start = html.indexOf('function officeInit(){');
  const end = html.indexOf('\nfunction officeBuild(', start);
  assert.ok(start >= 0 && end > start, 'officeInit must exist');
  let loadedSources = null;
  const context = {
    office: { started: false, loading: false },
    officeObserveStage() {},
    $: id => id === 'officeLoading' ? { textContent: '', classList: { remove() {} } } : {},
    document: { createElement: () => ({}) },
    officeHasWebGL: () => true,
    officeFallbackBuild() {},
    officeLoadThree(sources) { globalThis.loadedSources = sources; },
    requestAnimationFrame() { assert.fail('3D loader must not wait for requestAnimationFrame'); }
  };
  vm.runInNewContext(html.slice(start, end) + ';globalThis.initialize = officeInit;', context);
  context.initialize();
  assert.equal(context.office.loading, true);
  assert.equal(context.loadedSources.length, 3, 'all fallback CDN sources should be available immediately');
});


test('fallback hides the loading layer and renders above the empty canvas', () => {
  const start = html.indexOf('function officeFallbackBuild(');
  const end = html.indexOf('\nfunction officeHasWebGL(', start);
  assert.ok(start >= 0 && end > start, 'fallback renderer must exist');
  const source = html.slice(start, end);
  const hide = source.indexOf("$('officeLoading')?.classList.add('hidden')");
  const svg = source.indexOf("document.createElementNS");
  assert.ok(hide >= 0 && svg > hide, 'hide the spinner before optional SVG work');
  assert.match(source, /z-index:2/);
});
