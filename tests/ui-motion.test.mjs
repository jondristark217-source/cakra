import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const styleStart = html.indexOf('<style>');
const styleEnd = html.indexOf('</style>', styleStart);
const css = styleStart >= 0 && styleEnd > styleStart
  ? html.slice(styleStart + 7, styleEnd)
  : '';

test('3D office includes atmospheric motion and a restrained light sweep', () => {
  assert.ok(css.includes('@keyframes cakraAmbientDrift{'));
  assert.ok(css.includes('@keyframes cakraSweep{'));
  assert.ok(css.includes('.office3d-stage::after{'));
  assert.ok(css.includes('animation:cakraSweep'));
});

test('brand orbit and agent cards expose deliberate motion feedback', () => {
  assert.ok(css.includes('@keyframes cakraOrbit{'));
  assert.ok(css.includes('.mission-orbit svg{'));
  assert.ok(css.includes('animation:cakraOrbit'));
  assert.ok(css.includes('.agent-step{transition:'));
  assert.ok(css.includes('.agent-step:hover{'));
});

test('motion graphics honor the reduced-motion preference', () => {
  const marker = '@media(prefers-reduced-motion:reduce){';
  const reducedMotion = css.slice(css.lastIndexOf(marker));
  assert.ok(reducedMotion.includes('office3d-stage::after'));
  assert.ok(reducedMotion.includes('animation:none!important'));
  assert.ok(reducedMotion.includes('transition:none!important'));
});
