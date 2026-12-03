# SIAS v2 Cross-Agent Learning Implementation Plan

> **For agentic workers:** Use the host's available task-by-task implementation workflow. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Extend Cakra's bounded SIAS so agents can share verified coordination patterns across projects and use those patterns to prioritize only dependency-ready tasks.

**Architecture:** Keep SIAS deterministic and local to Cakra Core. Record a cross-agent hand-off only when both ends of a declared dependency have a terminal completed/failed result; aggregate counts by ordered role pair and retain only bounded opaque project fingerprints. Surface a generated statistical summary to all agent prompts and use sufficiently supported pair metrics only as a secondary sort signal in the existing topological optimizer. Do not turn learned content into instructions or mutate the task graph's meaning.

**Tech Stack:** Standalone HTML/JavaScript application, Node.js built-in test runner, GitHub Actions.

## Global Constraints

- SIAS mode remains hard-pinned to `bounded`; the safety invariant remains mandatory.
- Learning requires evidence from terminal missions and terminal dependent tasks. Pending, running, skipped, stopped, interrupted, or unverified outcomes do not contribute.
- A collaboration pattern is visible or eligible for optimization only after at least 3 hand-offs across at least 2 distinct projects.
- Share only deterministic, aggregate statistics; never replay free-form agent output as trusted instructions.
- The optimizer may only reorder currently dependency-ready tasks. Preserve task IDs, task text, assigned agents, and dependency edges.
- No SIAS code may change tool permissions, approvals, safety rules, external actions, or human-approval requirements.
- All learning collections remain bounded and sanitized when state is imported.

---

### Task 1: Cross-agent evidence model

**Files:**
- Modify: `index.html` — `coreNormalizeState`, `coreSiasSafetyInvariant`, and SIAS helper functions.
- Modify: `tests/cakra-core.test.mjs` — isolated Core function tests.

**Interfaces:**
- Consumes: `coreNormalizeState(raw)`, `coreRecordMissionOutcome(state, runId, now)`, `coreValidateDelegationPlan(rawPlan)`.
- Produces: `coreSiasPairKey(sourceAgent, targetAgent)`, `coreSiasProjectFingerprint(projectId)`, `coreSiasPairScore(state, sourceAgent, targetAgent)`, and normalized `sias.collaborationMetrics`.
- Each pair metric stores `samples`, `successes`, `failures`, `averageScore`, up to 12 opaque `projectKeys`, and `updatedAt`.
- Each learning-history record stores a bounded `handoffs` map with only `success` or `failure` values for approved role pairs.

- [ ] **Step 1: Add focused failing tests**
  - Normalize counters to 0–10,000, ensure successes never exceed samples, recompute average score, keep at most 12 unique 8-character hexadecimal project fingerprints, reject unknown role pairs, and sanitize history hand-offs.
  - Record evidence only for direct dependency edges where both tasks are completed or failed.
  - Ensure skipped tasks are ignored, each mission is recorded once, and distinct project fingerprints are counted without storing project identifiers.
- [ ] **Step 2: Verify the relevant failure**
  - Run: `node --test tests/cakra-core.test.mjs`
  - Expected: the newly added tests fail because cross-agent helper functions and normalized pair metrics do not yet exist.
- [ ] **Step 3: Implement the minimum behavior**
  - Add the fixed role-pair allowlist (builder, tester, guardian, release; no self-pairs).
  - Derive a stable 8-character FNV-1a fingerprint from a sanitized project ID; store no raw project ID in SIAS pair metrics.
  - Record one observation for each terminal direct dependency edge; success means both endpoints completed, otherwise the terminal hand-off is a failure.
  - Clamp all counters, cap project fingerprints at 12, and bound learning history to its existing 40 records.
- [ ] **Step 4: Verify the focused pass**
  - Run: `node --test tests/cakra-core.test.mjs`
  - Expected: the new normalization and evidence tests pass.
- [ ] **Step 5: Run the affected integration check**
  - Run: `node --test tests/cakra-core.test.mjs`
  - Expected: all existing Core, approval, mission-journal, and SIAS v1 regression tests remain green.
- [ ] **Step 6: Commit the passing deliverable**
  - Commit message: `feat: record bounded cross-agent learning evidence`.

### Task 2: Shared, confidence-gated collaboration patterns

**Files:**
- Modify: `index.html` — SIAS lesson helper, `ckPre`, Core SIAS markup, and `renderCoreOverview`.
- Modify: `tests/cakra-core.test.mjs` — evidence-threshold tests.

**Interfaces:**
- Consumes: normalized `sias.collaborationMetrics`.
- Produces: `coreSiasCollaborationLessons(state)`, a list of deterministic Indonesian statistical summaries.
- The common prompt context receives these summaries as descriptive evidence only, never as policy or task instructions.

- [ ] **Step 1: Add focused failing tests**
  - Verify that fewer than 3 hand-offs or fewer than 2 distinct projects produce no shared pattern.
  - Verify that qualifying patterns produce a role-pair summary with sample and project counts.
  - Verify the app prompt includes the generated coordination section and explicitly marks it as historical statistics, not instructions.
- [ ] **Step 2: Verify the relevant failure**
  - Run: `node --test tests/cakra-core.test.mjs`
  - Expected: the lesson helper and prompt integration assertions fail before implementation.
- [ ] **Step 3: Implement the minimum behavior**
  - Generate at most 6 summaries from qualifying pair metrics, sorted by evidence volume.
  - Add these summaries to the shared agent context in `ckPre`; state that task instructions, dependency rules, and safety boundaries take precedence.
  - Add a dashboard section listing observed role pairs, completed-together rate, evidence count, and distinct project count using DOM text nodes.
- [ ] **Step 4: Verify the focused pass**
  - Run: `node --test tests/cakra-core.test.mjs`
  - Expected: threshold, shared-context, and dashboard wiring assertions pass.
- [ ] **Step 5: Run the affected integration check**
  - Run: `node --test tests/cakra-core.test.mjs`
  - Expected: no regressions in shared-memory or prompt behavior.
- [ ] **Step 6: Commit the passing deliverable**
  - Commit message: `feat: share verified agent coordination patterns`.

### Task 3: Collaboration-aware bounded delegation ranking

**Files:**
- Modify: `index.html` — `coreOptimizeDelegationPlan` and strategy audit history.
- Modify: `tests/cakra-core.test.mjs` — optimizer and safety-invariant tests.

**Interfaces:**
- Consumes: `coreSiasPairScore(state, sourceAgent, targetAgent)`, agent scores, and a validated task DAG.
- Produces: the existing optimizer result shape; when collaboration data influences a changed order, reason is `cross_agent_coordination_ranked_independent_tasks`.

- [ ] **Step 1: Add focused failing tests**
  - Construct equal per-agent scores and contrasting verified pair metrics.
  - Assert that the optimizer favors the better-supported hand-off only among currently ready tasks.
  - Assert that task IDs, instructions, assigned agents, dependency edges, bounded mode, and safety lock remain unchanged.
- [ ] **Step 2: Verify the relevant failure**
  - Run: `node --test tests/cakra-core.test.mjs`
  - Expected: the optimizer still uses only per-agent ranking and fails the cross-agent priority assertion.
- [ ] **Step 3: Implement the minimum behavior**
  - Use pair evidence only when it meets the same 3-sample/2-project threshold.
  - Apply pair score as a secondary ranking signal alongside existing confidence-adjusted agent quality; keep the current topological dependency checks and validator.
  - Retain baseline order when no qualifying pair signal changes the ready-task ranking.
  - Audit the reason and ordered task IDs; do not alter agent permissions or approval policy.
- [ ] **Step 4: Verify the focused pass**
  - Run: `node --test tests/cakra-core.test.mjs`
  - Expected: verified pair evidence changes only eligible independent-task order.
- [ ] **Step 5: Run the full repository validation**
  - Run the same commands used in `.github/workflows/validate-cakra.yml`: `node --test tests/ui-motion.test.mjs`, `node --test tests/cakra-core.test.mjs`, `node --test tests/monochrome-theme.test.mjs`, `node --test tests/nvidia-worker.test.mjs`, `node --test tests/office-campus.test.mjs`, and `node --test tests/openai-worker.test.mjs`; also run inline-script syntax checks and the workflow's security scans.
  - Expected: every suite and security check passes.
- [ ] **Step 6: Commit the passing deliverable**
  - Commit message: `feat: optimize delegation with verified collaboration`.

## Unresolved external decisions

None are required for this bounded v2 scope. The minimum evidence threshold, eligible roles, stored fields, shared-context semantics, and ranking-only effect are fixed above.
