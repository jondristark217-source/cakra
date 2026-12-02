import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const styleStart = html.indexOf('<style>');
const styleEnd = html.indexOf('</style>', styleStart);
const css = styleStart >= 0 && styleEnd > styleStart
  ? html.slice(styleStart + 7, styleEnd)
  : '';
const motionStart = css.indexOf('/* Motion graphics');
const motionCss = css.slice(motionStart);
const compactMotionCss = motionCss.replaceAll('\n', '').replaceAll(' ', '').replaceAll('\t', '');

test('3D office includes atmospheric motion and a restrained light sweep', () => {
  assert.ok(compactMotionCss.includes('@keyframescakraAmbientDrift{'));
  assert.ok(compactMotionCss.includes('@keyframescakraSweep{'));
  assert.ok(compactMotionCss.includes('.office3d-stage::after{'));
  assert.ok(compactMotionCss.includes('animation:cakraSweep'));
});

test('brand orbit and agent cards expose deliberate motion feedback', () => {
  assert.ok(compactMotionCss.includes('@keyframescakraOrbit{'));
  assert.ok(compactMotionCss.includes('.mission-orbitsvg{'));
  assert.ok(compactMotionCss.includes('animation:cakraOrbit'));
  assert.ok(compactMotionCss.includes('.agent-step{transition:'));
  assert.ok(compactMotionCss.includes('.agent-step:hover{'));
});

test('motion graphics honor the reduced-motion preference', () => {
  const marker = '@media(prefers-reduced-motion:reduce){';
  const reducedStart = compactMotionCss.indexOf(marker);
  assert.ok(reducedStart >= 0);
  const reducedMotion = compactMotionCss.slice(reducedStart);
  assert.ok(reducedMotion.includes('.office3d-stage::after'));
  assert.ok(reducedMotion.includes('animation:none!important'));
  assert.ok(reducedMotion.includes('transition:none!important'));
});
