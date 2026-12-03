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
  assert.match(html, /function officeFallbackBuild\(/);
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
