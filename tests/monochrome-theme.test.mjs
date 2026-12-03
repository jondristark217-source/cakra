import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';

const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const styleStart = html.indexOf('<style>');
const styleEnd = html.indexOf('</style>', styleStart);
const css = styleStart >= 0 && styleEnd > styleStart
  ? html.slice(styleStart + 7, styleEnd)
  : '';

function hexChannels(hex) {
  let value = hex.replace(/^#/, '');
  if (value.length === 3 || value.length === 4) value = [...value.slice(0, 3)].map(part => part + part).join('');
  if (value.length !== 6 && value.length !== 8) return null;
  return [0, 2, 4].map(offset => Number.parseInt(value.slice(offset, offset + 2), 16));
}

function assertNeutral(channels, source) {
  assert.ok(channels.every(channel => channel === channels[0]),
    `Non-grayscale color ${source}: RGB(${channels.join(', ')})`);
}

test('dark and light themes expose the monochrome semantic palette', () => {
  const roots = [...css.matchAll(/:root\s*\{([^}]*)\}/g)].map(match => match[1]);
  const lightRoots = [...css.matchAll(/:root\[data-theme="light"\]\s*\{([^}]*)\}/g)].map(match => match[1]);
  assert.ok(roots.length, 'dark root palette must exist');
  assert.ok(lightRoots.length, 'light root palette must exist');
  const dark = roots.filter(root => /--glass-01-bg\s*:/.test(root)).at(-1);
  const light = lightRoots.filter(root => /--glass-01-bg\s*:/.test(root)).at(-1);
  assert.ok(dark, 'dark semantic glass palette must exist');
  assert.ok(light, 'light semantic glass palette must exist');
  assert.match(dark, /--bg\s*:\s*#000000/i);
  assert.match(dark, /--text\s*:\s*#f5f5f5/i);
  assert.match(light, /--bg\s*:\s*#ffffff/i);
  assert.match(light, /--text\s*:\s*#111111/i);
  for (const tier of ['01', '02', '03', '04']) {
    assert.match(dark, new RegExp(`--glass-${tier}-bg\\s*:`), `dark glass tier ${tier} is missing`);
    assert.match(light, new RegExp(`--glass-${tier}-bg\\s*:`), `light glass tier ${tier} is missing`);
  }
});

test('all authored CSS, SVG, and runtime color literals stay strictly grayscale', () => {
  for (const match of html.matchAll(/#([0-9a-f]{3,8})\b/gi)) {
    const channels = hexChannels(match[0]);
    if (channels) assertNeutral(channels, match[0]);
  }
  for (const match of html.matchAll(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)/gi)) {
    assertNeutral(match.slice(1, 4).map(Number), match[0]);
  }
  for (const match of html.matchAll(/0x([0-9a-f]{6})\b/gi)) {
    assertNeutral([0, 2, 4].map(offset => Number.parseInt(match[1].slice(offset, offset + 2), 16)), match[0]);
  }
});

test('Living Campus derives its lighting and scene background from the active app theme', () => {
  assert.match(html, /function officeThemePalette\(/);
  assert.match(html, /officeThemePalette\(office\.theme\)/);
  assert.match(html, /function officeSetNightMode\(\)/);
  assert.match(html, /function officeToggleTheme\(\)/);
  assert.match(html, /else if\(action==='night'\)officeToggleTheme\(\)/);
});

test('Liquid Glass tiers have blur-safe fallbacks and motion remains accessible', () => {
  assert.match(css, /--glass-01-blur/);
  assert.match(css, /--glass-02-blur/);
  assert.match(css, /--glass-03-blur/);
  assert.match(css, /--glass-04-blur/);
  assert.match(css, /@supports not\s*\(backdrop-filter:\s*blur\(1px\)\)/);
  assert.match(css, /@media\s*\(prefers-reduced-motion:\s*reduce\)/);
});

test('GPU quality degrades and recovers from measured FPS with hysteresis', () => {
  assert.match(html, /function officeAdaptQuality\(fps\)/);
  assert.ok(html.includes('lowFpsSamples'));
  assert.ok(html.includes('highFpsSamples'));
  assert.match(html, /officeAdaptQuality\(office\.fps\)/);
  assert.match(html, /renderer\.setPixelRatio\(q\.pixelRatio\)/);
  assert.match(html, /Math\.min\(Number\(window\.devicePixelRatio\)/);
});

test('the 3D animation loop pauses decorative motion for reduced-motion users', () => {
  const start = html.indexOf('function officeAnimate(){');
  const end = html.indexOf('function officeVisibility(){', start);
  assert.ok(start >= 0 && end > start, '3D animation loop must exist');
  const animate = html.slice(start, end);
  assert.ok(animate.includes('prefers-reduced-motion: reduce'));
  assert.ok(animate.includes('if(!reduceMotion){'));
  assert.ok(animate.includes('office.renderer.render'));
});


test('light campus lighting preserves visible grayscale detail instead of washing buildings out', () => {
  const start = html.indexOf('function officeThemePalette(theme){');
  const end = html.indexOf('\nfunction officeSetNightMode()', start);
  assert.ok(start >= 0 && end > start, 'officeThemePalette must exist');
  const functionSource = html.slice(start, end);
  const context = {};
  vm.runInNewContext(functionSource + ';globalThis.palette = officeThemePalette;', context);
  const light = context.palette('light');
  assert.ok(light.hemiIntensity <= 0.9, 'light-theme hemisphere intensity should be restrained');
  assert.ok(light.sunIntensity <= 1.0, 'light-theme sunlight should preserve material detail');
  assert.ok(light.background <= 0xf0f0f0, 'light-theme background should not be near pure white');
  assert.ok(light.floor < 0xe2e2e2, 'floor should retain contrast with white building surfaces');
});
