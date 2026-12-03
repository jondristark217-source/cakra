# SIAS v5 — Adaptive Multi-Agent Runtime Intelligence

**Status:** Implemented on `main`
**Date:** 2026-12-03
**Target:** Cakra Core, standalone HTML/JavaScript application

## Goal

Add a deterministic, evidence-gated runtime policy to SIAS v4. The policy adapts how many already-assigned, dependency-ready agent tasks may run concurrently while preserving the validated task graph and every existing approval and tool boundary.

## Runtime decision policy

- Scheduler inputs are normalized historical agent metrics recorded from terminal mission outcomes. Free-form task text, model explanations, unverified task results, and external telemetry are excluded.
- An agent is eligible for adaptive dispatch after at least five historical samples and an average quality score of at least 80/100.
- Builder is always dispatched alone, regardless of its evidence or the evidence of other ready tasks.
- Two tasks may run together only when at least two distinct ready agents independently meet the evidence threshold. Otherwise, the scheduler dispatches one best-supported task at a time; ties preserve validated plan order.
- Hard maximum parallelism remains two. Unknown or insufficient evidence defaults to serial execution.
- Scheduling is recalculated after each actual task-result batch. The policy never retries a failed task, reassigns an agent, changes task text, adds tasks, or alters dependency edges.

## Bounded runtime journal

Each delegated mission may contain one `runtimeIntelligence` snapshot:

- Fixed version 5, hard-pinned `maxParallel: 2`, effective `parallelism: 1 | 2`, and allowlisted mode/reason code.
- Evidence coverage and confidence are normalized to 0–1.
- At most eight compact decisions are retained. Each decision records at most two task IDs from the mission's validated graph, effective concurrency, a fixed reason code, confidence/coverage, and a timestamp.
- Imported snapshots are sanitized against the current mission task IDs and role assignments. Unknown IDs, duplicate roles, Builder-in-parallel records, arbitrary reason text, and oversized histories are discarded or clamped.
- Terminal, stopped, and interrupted missions remain terminal. Reload never resumes pending work implicitly.

## Integration

- `coreSiasRuntimePolicy` deterministically ranks currently ready tasks by evidence-adjusted historical quality and prefers distinct agent roles.
- `coreSiasOrchestrationAdvance` consumes the policy decision after dependency propagation and recalculates after each verified result batch.
- `coreNormalizeState` sanitizes v5 snapshots; `coreSiasSafetyInvariant` validates the task-scoped runtime history.
- `renderCoreOverview` displays mode, concurrency, evidence coverage, confidence, reason code, and last dispatched task IDs using safe DOM text APIs.
- Existing v1 learning, v2 collaboration ranking, v3 forecasting, v4 DAG orchestration, approval records, OpenAI/NVIDIA worker boundaries, and standalone app delivery remain in place.

## Safety invariants

- SIAS stays hard-pinned to `mode: bounded` and `safetyLocked: true`.
- Effective concurrency never exceeds two; Builder always runs exclusively.
- No agent reassignment, automatic retry, task creation, task-text rewriting, new tool permission, external action, or approval bypass is introduced.
- Only terminal, normalized historical metrics influence runtime adaptation.
- Invalid or corrupted safety/runtime snapshots fail closed.
- Runtime history contains no credentials, prompt text, task outputs, or free-form explanations.

## Acceptance criteria

- No historical evidence produces a serial dispatch.
- Two distinct agents with at least five samples and quality of at least 80/100 may be dispatched concurrently.
- A weak or unknown peer keeps dispatch serial, with the best-supported ready agent selected first.
- Duplicate tasks for one agent are never run concurrently.
- Builder remains exclusive.
- Imported runtime snapshots are clamped, task-scoped, bounded to eight decisions, and validated by the safety invariant.
- Failed dependencies remain skipped, terminal tasks are never retried, and v4 stop/reload behavior remains unchanged.
- The runtime dashboard is rendered using `textContent`.
- All repository validation workflows pass.
