# SIAS v6 Autonomous Agent Evolution Implementation Plan

> **For agentic workers:** Use the host's available task-by-task implementation workflow. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add deterministic, bounded champion/challenger evolution for Cakra's Builder, Tester, Guardian, and Release strategies.

**Architecture:** Keep SIAS v6 local to Cakra Core. A fixed source-defined strategy catalog feeds bounded mission-scoped assignments; only verified terminal task outcomes update a balanced trial ledger, and a deterministic evaluator promotes or rejects candidates.

**Tech Stack:** Standalone HTML and JavaScript, Node.js built-in test runner, GitHub Actions.

## Global Constraints

- Preserve `mode: bounded` and `safetyLocked: true`.
- Do not mutate task IDs, task text, role assignments, dependency edges, tool permissions, approval requirements, or worker security boundaries.
- Preserve Builder exclusivity and the existing maximum of two concurrent read-only tasks.
- Do not introduce automatic retries, agent reassignment, task creation, prompt-policy mutation, external actions, or approval bypass.
- Use only allowlisted strategy IDs and fixed guidance. Never persist free-form model-generated strategy instructions.
- Only verified terminal outcomes from completed/attention/failed missions may contribute. Stopped and interrupted outcomes are excluded.
- Keep every new collection bounded and validate imported data against fixed role/strategy/task allowlists.
- Work directly on `main`; do not create pull requests.

---

### Task 1: Evolution catalog, state normalization, and invariant

**Files:**
- Modify: `index.html` — `coreNormalizeState`, v6 pure helpers, `coreSiasSafetyInvariant`.
- Test: `tests/cakra-core.test.mjs` — fixed catalog and malformed-import coverage.

**Interfaces:**
- Consumes: existing `state.sias.agentMetrics`, `coreCleanText`, and mission `delegation`.
- Produces: `coreSiasEvolutionCatalog`, `coreNormalizeSiasEvolution`, `coreNormalizeSiasEvolutionAssignments`, `coreSiasEvolutionInvariant`.

- [ ] Add tests for exact allowlists, fixed thresholds, strategy stat clamping, unknown strategy removal, history bounds, task-scoped assignments, and invalid-state rejection.
- [ ] Run `node --test tests/cakra-core.test.mjs` and confirm the new v6 helper assertions fail before implementation.
- [ ] Implement source-defined Builder/Tester/Guardian/Release strategy catalogs and version-6 sanitizers. Seed baseline lifetime statistics from existing verified agent metrics.
- [ ] Extend the hard safety invariant to check v6 thresholds, catalog IDs, trial counters, strategy statistics, history size, and per-mission task/role binding.
- [ ] Run `node --test tests/cakra-core.test.mjs`; all prior v1–v5 safety tests and new normalization tests must pass.

### Task 2: Balanced trials and terminal-outcome evaluation

**Files:**
- Modify: `index.html` — `coreSetDelegationPlan`, `coreRecordMissionOutcome`, evolution proposal/assignment/record helpers.
- Test: `tests/cakra-core.test.mjs` — evidence gating, balanced allocation, promotion, rejection, and stopped-run coverage.

**Interfaces:**
- Consumes: `coreSiasEvolutionPropose`, `coreSiasEvolutionAssignments`, `coreSiasEvolutionRecord`.
- Produces: `run.evolutionAssignments`, `run.evolutionRecordedAt`, and bounded `state.sias.evolution.history`.

- [ ] Test that four samples cannot propose a candidate, five can, and a candidate is selected only from its role's fixed catalog.
- [ ] Test deterministic balancing, no task-graph mutation, five-per-arm promotion at a 10-point margin, rejection by ten challenger samples, and stopped-run exclusion.
- [ ] Assign one strategy per participating role after plan validation; aggregate that role's terminal task results into one sample per mission.
- [ ] Record outcomes exactly once and compare balanced champion/challenger trial scores. Promote on the fixed threshold; otherwise retain or reject the challenger without changing task execution.
- [ ] Run `node --test tests/cakra-core.test.mjs` and verify SIAS v4/v5 orchestration and runtime dispatch regressions remain green.

### Task 3: Prompt integration, dashboard, and repository verification

**Files:**
- Modify: `index.html` — `ckPre`, `renderCoreOverview`, Core SIAS panel markup.
- Modify: `tests/cakra-core.test.mjs` — prompt and dashboard integration assertions.
- Create: `docs/specs/2026-12-03-sias-v6-autonomous-agent-evolution.md`.
- Create: `docs/plans/2026-12-03-sias-v6-autonomous-agent-evolution.md`.

**Interfaces:**
- Consumes: `coreSiasEvolutionSummary` and `coreSiasEvolutionStrategyContext`.
- Produces: strategy-specific, safety-qualified agent context and a text-safe dashboard view.

- [ ] Verify the prompt uses only source-defined guidance and explicitly states that task, dependency, approval, permission, and safety rules remain higher priority.
- [ ] Render Champion, Challenger, trial sample counts, promotion/rejection totals, and latest decision using `textContent`.
- [ ] Run all commands in `.github/workflows/validate-cakra.yml`, including inline JavaScript syntax checks, worker parity, and credential/security scans.
- [ ] Commit passing changes directly to `main`, then inspect push-triggered validation and Pages deployment runs for that exact commit.

## Verification commands

- Focused: `node --test tests/cakra-core.test.mjs`.
- Full suites: `node --test tests/ui-motion.test.mjs`, `node --test tests/minimal-interface.test.mjs`, `node --test tests/cakra-core.test.mjs`, `node --test tests/monochrome-theme.test.mjs`, `node --test tests/nvidia-worker.test.mjs`, `node --test tests/office-campus.test.mjs`, and `node --test tests/openai-worker.test.mjs`.
- Follow the remaining inline-script syntax, Claude-removal, credential-scan, worker-template parity, backup-recovery, and layout checks in `.github/workflows/validate-cakra.yml`.

## Unresolved product decisions

None. The role allowlists, strategy variants, sample thresholds, promotion margin, trial ceiling, persistence bounds, and safety constraints are fixed by the approved v6 design.