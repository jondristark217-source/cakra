import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';

const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const normalizerStart = html.indexOf('function normalizeCakraCoreState(');
const registryStart = html.indexOf('\nconst CORE_AGENT_REGISTRY', normalizerStart);
assert.ok(normalizerStart >= 0 && registryStart > normalizerStart,
  'Cakra Core normalization and factory must be defined before the agent registry');

const source = html.slice(normalizerStart, registryStart);
const context = vm.createContext({});
vm.runInContext(source + '\nglobalThis.__cakraCore = { normalizeCakraCoreState, createCakraCore };', context);
const { normalizeCakraCoreState, createCakraCore } = context.__cakraCore;

function makeCore(overrides = {}) {
  let timestamp = 1_800_000_000_000;
  let sequence = 0;
  const state = normalizeCakraCoreState(null);
  const persistCalls = [];
  const core = createCakraCore({
    state,
    now: () => ++timestamp,
    idFactory: () => 'core-test-' + (++sequence),
    persist: () => persistCalls.push(state.events.length),
    ...overrides,
  });
  return { state, core, persistCalls };
}

test('recovers an unfinished task as interrupted after a page reload', () => {
  const state = normalizeCakraCoreState({
    activeTaskId: 'task-live',
    tasks: [{ id: 'task-live', goal: 'Implement a feature', status: 'running', stages: [] }],
    events: [],
    approvals: [],
  });

  assert.equal(state.activeTaskId, '');
  assert.equal(state.tasks[0].status, 'interrupted');
  assert.ok(state.tasks[0].completedAt > 0);
});

test('coordinates task lifecycle and records specialist stage transitions', () => {
  const { state, core, persistCalls } = makeCore();
  const task = core.beginTask({
    goal: 'Build and verify a feature',
    mode: 'autonomous',
    projectId: 'project-1',
    leadAgent: 'architect',
    agents: ['architect', 'builder', 'tester'],
  });

  assert.equal(state.activeTaskId, task.id);
  assert.equal(task.status, 'running');

  core.setAgentStage(task.id, 'architect', 'run', 'Preparing the plan');
  core.setAgentStage(task.id, 'architect', 'ok', 'Plan ready');
  core.setAgentStage(task.id, 'builder', 'run', 'Writing project files');
  core.finishTask(task.id, {
    status: 'completed',
    summary: 'Feature built and checked',
    changedFiles: ['index.html'],
  });

  const snapshot = core.snapshot();
  const savedTask = snapshot.tasks.find(item => item.id === task.id);
  assert.equal(state.activeTaskId, '');
  assert.equal(savedTask.status, 'completed');
  assert.equal(savedTask.summary, 'Feature built and checked');
  assert.deepEqual(Array.from(savedTask.changedFiles), ['index.html']);
  assert.equal(savedTask.stages.find(item => item.agent === 'architect').status, 'ok');
  assert.ok(snapshot.events.some(event => event.type === 'task.completed'));
  assert.ok(persistCalls.length >= 4);
});

test('rejects overlapping task starts rather than losing the active task', () => {
  const { core } = makeCore();
  core.beginTask({ goal: 'First task', agents: ['builder'] });

  assert.throws(
    () => core.beginTask({ goal: 'Second task', agents: ['tester'] }),
    /already active|sedang berjalan/i,
  );
});

test('requires explicit user approval for irreversible external actions', () => {
  const { state, core } = makeCore();
  const task = core.beginTask({ goal: 'Prepare deployment', agents: ['release'] });

  const authorization = core.authorize({
    agent: 'release',
    action: 'deploy',
    scope: 'production',
    reason: 'Publish the current build',
  });

  assert.equal(authorization.decision, 'approval_required');
  assert.ok(authorization.approvalId);
  const approval = core.snapshot().approvals.find(item => item.id === authorization.approvalId);
  assert.equal(approval.status, 'pending');
  assert.equal(approval.taskId, task.id);

  const resolution = core.resolveApproval(authorization.approvalId, 'approved');
  assert.equal(resolution.status, 'approved');
  assert.equal(core.snapshot().approvals[0].status, 'approved');
  assert.equal(state.activeTaskId, task.id);
});

test('denies secret extraction, unrestricted shell, and unknown actions', () => {
  const { core } = makeCore();

  for (const action of ['secret_read', 'credential_export', 'unrestricted_shell', 'unknown_operation']) {
    const result = core.authorize({ agent: 'builder', action, scope: 'workspace' });
    assert.equal(result.decision, 'deny', action + ' must fail closed');
  }
  assert.equal(core.authorize({ agent: 'tester', action: 'deploy', scope: 'production' }).decision, 'deny');
  core.beginTask({ goal: 'Check approval role policy', agents: ['builder'] });
  assert.throws(() => core.requestApproval({ agent: 'builder', action: 'unknown_external_action' }), /tidak diizinkan/i);
});

test('enforces least-privilege capabilities for project writes', () => {
  const { core } = makeCore();

  assert.equal(core.authorize({ agent: 'builder', action: 'project_write' }).decision, 'allow');
  assert.equal(core.authorize({ agent: 'tester', action: 'project_write' }).decision, 'deny');
  assert.equal(core.authorize({ agent: 'tester', action: 'project_read' }).decision, 'allow');
  assert.equal(core.authorize({ agent: 'tester', action: 'test' }).decision, 'allow');
});

test('shares active objective and agent capabilities through one core context', () => {
  const { core } = makeCore();
  core.beginTask({
    goal: 'Refactor the project safely',
    mode: 'autonomous',
    projectId: 'project-2',
    leadAgent: 'architect',
    agents: ['architect', 'builder', 'tester'],
  });

  const context = core.contextFor('tester');
  assert.match(context, /CAKRA CORE/i);
  assert.match(context, /Refactor the project safely/);
  assert.match(context, /tester/i);
  assert.match(context, /project_read/);
  assert.match(context, /project_write/);
});

test('records decisions and refuses to resolve an approval more than once', () => {
  const { core } = makeCore();
  core.beginTask({ goal: 'Prepare a database migration', agents: ['builder'] });
  const approval = core.requestApproval({
    agent: 'builder',
    action: 'database_write',
    scope: 'production database',
    reason: 'Apply a schema migration',
  });

  assert.equal(core.resolveApproval(approval.id, 'rejected').status, 'rejected');
  assert.throws(() => core.resolveApproval(approval.id, 'approved'), /already resolved|sudah diproses/i);
});

test('grants irreversible actions only once for the matching task, agent, and scope', () => {
  const { core } = makeCore();
  const task = core.beginTask({ goal: 'Publish a release', agents: ['release'] });
  const request = core.authorize({
    agent: 'release',
    action: 'deploy',
    scope: 'staging',
    reason: 'Publish the validated build',
  });

  assert.equal(request.decision, 'approval_required');
  core.resolveApproval(request.approvalId, 'approved');

  const allowed = core.authorize({
    agent: 'release',
    action: 'deploy',
    scope: 'staging',
    taskId: task.id,
  });
  assert.equal(allowed.decision, 'allow');

  const replay = core.authorize({
    agent: 'release',
    action: 'deploy',
    scope: 'staging',
    taskId: task.id,
  });
  assert.equal(replay.decision, 'approval_required');
});

test('wires the Core into autonomous missions, direct agent sessions, and tool permissions', () => {
  assert.match(html, /coreTask=CakraCore\.beginTask\(\{goal:text,mode:'autonomous'/);
  assert.match(html, /mode:'agent:'\+role/);
  assert.match(html, /CakraCore\.contextFor\(personalKey\)/);
  assert.match(html, /CakraCore\.contextFor\(meta\.agent\)/);
  assert.match(html, /authorize\('project_write'/);
  assert.match(html, /authorize\('test'/);
  assert.match(html, /id="coreAuditBtn"/);
  assert.match(html, /function showCakraCoreAudit\(/);
  const registryStart = html.indexOf('const CORE_AGENT_REGISTRY=[');
  const registryEnd = html.indexOf('];', registryStart);
  const registry = html.slice(registryStart, registryEnd);
  for (const agent of ['architect', 'builder', 'tester', 'guardian', 'release', 'report']) {
    assert.match(registry, new RegExp(`key:'${agent}'[^}]*memory_write`));
  }
  assert.match(registry, /key:'builder'[^}]*project_write/);
  assert.doesNotMatch(registry.replace(/key:'builder'[^}]*\}/, ''), /project_write/);
});

test('checks syntax of the full inline Cakra application script', () => {
  const scripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)];
  assert.equal(scripts.length, 1, 'the standalone application should have one inline script');
  assert.doesNotThrow(
    () => new vm.Script(scripts[0][1], { filename: 'index.html:inline-script' }),
    'the inline application script must parse without syntax errors',
  );
});

test('allows each specialist to write its own private memory without granting it to other agents', () => {
  const { core } = makeCore();
  for (const agent of ['architect', 'builder', 'tester', 'guardian', 'release', 'report']) {
    assert.equal(core.authorize({ agent, action: 'memory_write', scope: 'agent memory' }).decision, 'allow');
  }
  assert.equal(core.authorize({ agent: 'outsider', action: 'memory_write' }).decision, 'deny');
});

test('expires pending and approved permissions when their originating task ends', () => {
  const { core } = makeCore();
  const task = core.beginTask({ goal: 'Release a production build', agents: ['release'] });
  const request = core.authorize({ agent: 'release', action: 'deploy', scope: 'production' });
  core.resolveApproval(request.approvalId, 'approved');
  core.finishTask(task.id, { status: 'completed' });

  assert.equal(core.snapshot().approvals[0].status, 'expired');
  assert.equal(core.authorize({
    agent: 'release',
    action: 'deploy',
    scope: 'production',
    taskId: task.id,
  }).decision, 'deny');
});

test('does not create orphaned approval requests without an active mission', () => {
  const { core } = makeCore();
  assert.throws(() => core.requestApproval({
    agent: 'release',
    action: 'deploy',
    scope: 'production',
  }), /misi aktif/i);
});
