import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');

function extractFunction(name) {
  const marker = 'function ' + name + '(';
  const start = html.indexOf(marker);
  assert.notEqual(start, -1, name + ' must exist in the app source');
  const signatureEnd = html.indexOf(')', start);
  const open = html.indexOf('{', signatureEnd);
  assert.ok(signatureEnd >= start && open > signatureEnd, name + ' must have a body');
  let depth = 0;
  let quote = '';
  let escaped = false;
  let lineComment = false;
  let blockComment = false;

  for (let i = open; i < html.length; i += 1) {
    const char = html[i];
    const next = html[i + 1];
    if (lineComment) {
      if (char === '\n') lineComment = false;
      continue;
    }
    if (blockComment) {
      if (char === '*' && next === '/') { blockComment = false; i += 1; }
      continue;
    }
    if (quote) {
      if (escaped) { escaped = false; continue; }
      if (char === '\\') { escaped = true; continue; }
      if (char === quote) quote = '';
      continue;
    }
    if (char === '/' && next === '/') { lineComment = true; i += 1; continue; }
    if (char === '/' && next === '*') { blockComment = true; i += 1; continue; }
    if (char === "'" || char === '"' || char.charCodeAt(0) === 96) { quote = char; continue; }
    if (char === '{') depth += 1;
    if (char === '}') {
      depth -= 1;
      if (depth === 0) return html.slice(start, i + 1);
    }
  }
  assert.fail(name + ' has an unterminated body');
}

function loadQuality() {
  const names = ['coreSiasQualitySnapshot', 'coreSiasQualityRecommendations'];
  const context = vm.createContext({ Math, Number, Array, Object, String, Boolean });
  const source = names.map(extractFunction).join('\n');
  vm.runInContext(source + '\nthis.api = {' + names.map(name => name + ':' + name).join(',') + '};', context);
  return context.api;
}

function makeState(overrides = {}) {
  return {
    sias: {
      mode: 'bounded',
      enabled: true,
      safetyLocked: true,
      learningHistory: [],
      agentMetrics: {},
      ...overrides,
    },
  };
}

test('quality intelligence refuses to claim health without enough mission evidence', () => {
  const quality = loadQuality();
  const snapshot = quality.coreSiasQualitySnapshot(makeState(), 1000);
  assert.equal(snapshot.status, 'insufficient_evidence');
  assert.equal(snapshot.sampleCount, 0);
  assert.equal(snapshot.missionSuccessRate, null);
  assert.equal(snapshot.trend.direction, 'insufficient_evidence');
  assert.equal(quality.coreSiasQualityRecommendations(snapshot)[0].code, 'collect_quality_evidence');
});

test('quality intelligence detects mission regression from the last five outcomes', () => {
  const quality = loadQuality();
  const history = [
    ...Array.from({ length: 5 }, (_, index) => ({ runId: 'baseline-' + index, status: 'completed', at: index + 1 })),
    { runId: 'recent-0', status: 'completed', at: 6 },
    { runId: 'recent-1', status: 'failed', at: 7 },
    { runId: 'recent-2', status: 'failed', at: 8 },
    { runId: 'recent-3', status: 'attention', at: 9 },
    { runId: 'recent-4', status: 'failed', at: 10 },
  ];
  const snapshot = quality.coreSiasQualitySnapshot(makeState({ learningHistory: history }), 1000);
  assert.equal(snapshot.sampleCount, 10);
  assert.equal(snapshot.missionSuccessRate, 60);
  assert.equal(snapshot.trend.direction, 'declining');
  assert.equal(snapshot.trend.previousSuccessRate, 100);
  assert.equal(snapshot.trend.recentSuccessRate, 20);
  assert.equal(snapshot.status, 'critical');
  assert.ok(quality.coreSiasQualityRecommendations(snapshot).some(item => item.code === 'regression_review'));
});

test('quality intelligence orders mission evidence by timestamp before deriving trends', () => {
  const quality = loadQuality();
  const history = [
    ...Array.from({ length: 5 }, (_, index) => ({ runId: 'recent-' + index, status: 'failed', at: index + 6 })),
    ...Array.from({ length: 5 }, (_, index) => ({ runId: 'baseline-' + index, status: 'completed', at: index + 1 })),
  ];
  const snapshot = quality.coreSiasQualitySnapshot(makeState({ learningHistory: history }));
  assert.equal(snapshot.sampleCount, 10);
  assert.equal(snapshot.trend.direction, 'declining');
  assert.equal(snapshot.trend.previousSuccessRate, 100);
  assert.equal(snapshot.trend.recentSuccessRate, 0);
  assert.equal(snapshot.evidenceIntegrity.validCount, 10);
  assert.equal(snapshot.evidenceIntegrity.analyzedCount, 10);
});

test('quality intelligence deduplicates run IDs and ignores malformed evidence without mutating state', () => {
  const quality = loadQuality();
  const state = makeState({ learningHistory: [
    { runId: 'm1', status: 'completed', at: 1 },
    { runId: 'm2', status: 'completed', at: 2 },
    { runId: 'm2', status: 'failed', at: 3 },
    { runId: 'm3', status: 'completed', at: 4 },
    { status: 'completed', at: 5 },
  ] });
  const before = JSON.stringify(state);
  const snapshot = quality.coreSiasQualitySnapshot(state);
  assert.equal(snapshot.sampleCount, 3);
  assert.equal(snapshot.completedCount, 2);
  assert.equal(snapshot.failedCount, 1);
  assert.equal(snapshot.missionSuccessRate, 67);
  assert.equal(snapshot.evidenceIntegrity.sourceCount, 5);
  assert.equal(snapshot.evidenceIntegrity.validCount, 3);
  assert.equal(snapshot.evidenceIntegrity.duplicateCount, 1);
  assert.equal(snapshot.evidenceIntegrity.invalidCount, 1);
  assert.equal(snapshot.evidenceIntegrity.truncatedCount, 0);
  assert.equal(snapshot.evidenceIntegrity.analyzedCount, 3);
  assert.ok(quality.coreSiasQualityRecommendations(snapshot).some(item => item.code === 'quality_evidence_integrity_review'));
  assert.equal(JSON.stringify(state), before);
});

test('quality intelligence flags low-reliability agents and returns bounded role-specific advice', () => {
  const quality = loadQuality();
  const snapshot = quality.coreSiasQualitySnapshot(makeState({
    learningHistory: [
      { runId: 'm1', status: 'completed', at: 1 },
      { runId: 'm2', status: 'completed', at: 2 },
      { runId: 'm3', status: 'completed', at: 3 },
    ],
    agentMetrics: {
      tester: { samples: 4, averageScore: 58, successes: 2, failures: 2 },
    },
  }), 1000);
  assert.equal(snapshot.atRiskAgents.length, 1);
  assert.equal(snapshot.atRiskAgents[0].agent, 'tester');
  const recommendations = quality.coreSiasQualityRecommendations(snapshot);
  assert.ok(recommendations.some(item => item.code === 'tester_review'));
  assert.ok(recommendations.length <= 3);
});

test('quality intelligence pauses when bounded safety invariants are unavailable and never mutates state', () => {
  const quality = loadQuality();
  const state = makeState({
    safetyLocked: false,
    learningHistory: [{ runId: 'm1', status: 'failed', at: 1 }],
  });
  const before = JSON.stringify(state);
  const snapshot = quality.coreSiasQualitySnapshot(state, 1000);
  assert.equal(snapshot.status, 'guarded');
  assert.equal(quality.coreSiasQualityRecommendations(snapshot)[0].code, 'quality_paused');
  assert.equal(JSON.stringify(state), before);
});

test('quality intelligence respects the existing SIAS disabled switch', () => {
  const quality = loadQuality();
  const snapshot = quality.coreSiasQualitySnapshot(makeState({ enabled: false }), 1000);
  assert.equal(snapshot.status, 'disabled');
  assert.equal(quality.coreSiasQualityRecommendations(snapshot)[0].code, 'quality_disabled');
});

test('quality intelligence is integrated into the existing minimal SIAS panel', () => {
  assert.match(html, /id="coreSiasQualityList"/);
  assert.match(html, /Autonomous Quality Intelligence · v0\.0\.0\.3/);
  assert.match(html, /Integritas bukti:/);
  assert.match(html, /coreSiasQualitySnapshot\(S\.core/);
  assert.match(html, /coreSiasQualityRecommendations\(/);
});
