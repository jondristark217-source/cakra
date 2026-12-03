# SIAS v8 Implementation Plan — Collective Deliberation

**Status:** Implemented and validated on `main`  
**Date:** 2026-12-03  
**Integration:** Direct commits to `main`; no pull request.  
**Stack:** Standalone HTML/JavaScript, Node.js built-in test runner, GitHub Actions, GitHub Pages.

## Constraints

- Reuse existing Builder, Tester, Guardian, and Release worker responses; do not add model calls.
- Keep `mode: bounded`, `safetyLocked: true`, validated task IDs/text/roles/dependencies, Builder exclusivity, and the two-task concurrency ceiling unchanged.
- Derive agent/task identity from Core's validated mission graph, never from model JSON.
- Require same-mission terminal evidence with completion timestamps.
- Keep consensus advisory. Never change approvals, permissions, release authorization, tools, policy, scheduling, or task graph.
- Preserve raw assessment output only transiently; never place it in the ordinary task-result field.
- Render dashboard output through `textContent` and DOM node creation.

## Completed implementation tasks

### 1. Policy, schema, and snapshot integrity

- [x] Add v8 policy normalization with immutable thresholds and collection limits.
- [x] Add strict assessment normalization for role, task, stance, text, confidence metadata, evidence IDs, and concern codes/severity.
- [x] Reconstruct mission-scoped deliberation snapshots from the mission delegation graph.
- [x] Add a hard SIAS invariant for global policy and all mission snapshots.
- [x] Preserve old missions without a delegation plan and stopped/interrupted snapshot normalization.

### 2. Capture and consensus engine

- [x] Add bounded extraction of one assessment block from an existing worker response.
- [x] Capture before ordinary result truncation while keeping raw output transient.
- [x] Derive candidate role/task/time from Core; reject duplicate, malformed, stale, unknown, and cross-mission evidence.
- [x] Select the latest assessment per role by trusted completion time and DAG order.
- [x] Implement equal-weight support, abstention denominator, confidence neutrality, 75% threshold, and insufficient/contested statuses.
- [x] Preserve Guardian medium/high safety dissent with priority inside the six-item aggregate concern cap.
- [x] Freeze terminal results once and exclude stopped/interrupted missions.

### 3. Existing prompt and dashboard integration

- [x] Add a syntactically valid JSON assessment example and explicit allowlists to existing worker prompts.
- [x] Include advisory deliberation context in subsequent role prompts.
- [x] Reuse the current worker call path; add no model invocation.
- [x] Add a compact SIAS v8 dashboard panel for status, participants, support ratio, evidence references, assessments, and concerns.
- [x] Use safe DOM text APIs for all agent-provided strings.

### 4. Tests, CI, and deployment

- [x] Add v8 regression coverage for fixed policy, terminal evidence binding, malformed/duplicate submissions, timestamp validation, deterministic role selection, consensus, abstention, Guardian dissent, mission exclusion, frozen records, snapshot tampering, prompts, and dashboard rendering.
- [x] Run the repository's core suite: 78 tests passed, 0 failed.
- [x] Run motion, minimal interface, monochrome theme, campus, NVIDIA Worker, and OpenAI Worker suites.
- [x] Pass inline JavaScript syntax checks, Worker source parity, legacy provider scan, credential scan, backup-recovery checks, model catalog checks, and layout checks.
- [x] Verify GitHub Actions `Validate Cakra` success on the implementation commit.
- [x] Verify GitHub Pages deployment success on the implementation commit.

**Implementation verification commit:** `a44ec2714d369091fe96f9ffe6f45fd27b9fdcba`

## Verification commands from the repository workflow

- `node --test tests/ui-motion.test.mjs`
- `node --test tests/minimal-interface.test.mjs`
- `node --test tests/cakra-core.test.mjs`
- `node --test tests/monochrome-theme.test.mjs`
- `node --test tests/nvidia-worker.test.mjs`
- `node --test tests/office-campus.test.mjs`
- `node --test tests/openai-worker.test.mjs`
- Inline-script `node --check`, standalone Worker parity, credential/legacy-provider scans, backup recovery, model catalog, and layout checks as defined in `.github/workflows/validate-cakra.yml`.

## Delivery note

A pre-existing SVG preview `srcdoc` newline syntax error was corrected during validation so the repository's inline JavaScript syntax gate could run to completion. No source branches or unrelated commits were deleted.
