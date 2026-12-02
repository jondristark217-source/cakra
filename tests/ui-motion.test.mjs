import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const css = html.match(/<style>([\\s\\S]*?)<\\/style>/)?.[1] ?? '';

test('3D office includes atmospheric motion and a restrained light sweep', () => {
  assert.match(css, /@keyframes\\s+cakraAmbientDrift/);
  assert.match(css, /@keyframes\\s+cakraSweep/);
  assert.match(css, /\\.office3d-stage::after\\{[^}]*animation:cakraSweep/);
});

test('brand orbit and agent cards expose deliberate motion feedback', () => {
  assert.match(css, /@keyframes\\s+cakraOrbit/);
  assert.ok(css.includes('.mission-orbit svg{'));
  assert.ok(css.includes('animation:cakraOrbit'));
  assert.ok(css.includes('.agent-step{transition:'));
  assert.ok(css.includes('.agent-step:hover{'));
});

test('motion graphics preserve the reduced-motion preference', () => {
  assert.match(css, /@media\\s*\\(prefers-reduced-motion\\s*:\\s*reduce\\)[\\s\\S]*?animation-duration:\\.01ms!important/);
  assert.match(css, /@media\\s*\\(prefers-reduced-motion\\s*:\\s*reduce\\)[\\s\\S]*?transition-duration:\\.01ms!important/);
});
