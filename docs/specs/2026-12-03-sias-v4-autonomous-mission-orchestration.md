# SIAS v4 — Autonomous Mission Orchestration

**Status:** Implemented on main; CI validation and Pages deployment passed for code commit `36ddbe01730c88df8dd7b8cc152b34b9079988cf`
**Date:** 2026-12-03
**Target:** Cakra Core, standalone HTML/JavaScript application

## Goal

Extend SIAS from planning and forecasting into a bounded runtime coordinator that advances a validated mission graph using live, verified task outcomes. The coordinator decides what is dependency-ready next; existing agents continue to perform only their assigned task.

## Runtime model

- `coreSiasOrchestrationAdvance(state, runId, now)` evaluates a persisted, validated task DAG and returns a deterministic decision: `dispatched`, `waiting`, `completed`, `attention`, `blocked`, or `halted`.
- Only pending tasks whose declared dependencies are completed may be dispatched.
- Builder remains exclusive. Read-only review work may run in parallel, with a hard limit of two concurrent tasks.
- The executor awaits each dispatch batch, records actual task results, then asks SIAS v4 for the next decision. Scheduling is dynamic and state-based, not a precomputed list of waves.
- When a dependency fails or is skipped, pending descendants are marked skipped. Independent dependency-ready work may continue.
- Terminal task outcomes are not retried. Failed tasks are not reassigned. The task graph, task text, role assignments, and dependency edges remain unchanged.

## Bounded persistence

Each mission run may contain one sanitized `orchestration` snapshot:

- `version`: fixed at 4.
- `status`: allowlisted runtime state.
- `maxParallel`: hard-pinned to 2.
- `dispatchCount`: clamped to 0–8.
- `blockedTaskIds`: at most eight existing task IDs.
- `waveHistory`: at most eight compact records, with at most two existing task IDs per dispatch.
- `lastDecision` and `updatedAt`: bounded diagnostic metadata.

Imported snapshots are normalized against the actual mission task IDs. Unknown IDs, oversized histories, and unsafe concurrency values are discarded or clamped. The mission journal remains capped at 24 runs.

## Integration

- Saving a validated plan initializes its v4 orchestration journal alongside the SIAS v3 forecast.
- Mission execution calls the coordinator after each result batch and consumes only the returned tasks.
- The Core dashboard renders orchestration status and counts through DOM nodes and `textContent`.
- Existing SIAS v1 learning, v2 collaboration ranking, v3 forecast/calibration, mission approvals, and worker boundaries remain unchanged.

## Safety invariants

- SIAS mode remains hard-pinned to `bounded`; `safetyLocked` remains mandatory.
- The coordinator fails closed if the safety invariant or plan validation fails.
- Maximum parallelism stays at two; Builder dispatch remains exclusive.
- No automatic retry, agent reassignment, task creation, prompt rewrite, new tool permission, approval bypass, deployment, or external side effect is introduced.
- Failed/skipped dependencies cannot unlock downstream tasks.
- Orchestration history is bounded and imported IDs must match the mission task graph.
- User stop/reload semantics remain terminal; interrupted missions are never resumed implicitly.

## Acceptance criteria

- A Builder task is dispatched alone; after it completes, at most two dependency-ready review tasks are dispatched together.
- The next dispatch is computed from recorded runtime statuses, not a fixed precomputed wave schedule.
- A failed dependency blocks and skips descendants without retry or reassignment.
- Completed tasks are never dispatched again.
- Breaking the bounded SIAS invariant produces a halted decision with no task transition.
- Imported orchestration state is sanitized, bounded, and task-scoped.
- Dashboard status is rendered using safe DOM text APIs.
- Existing regression and security suites remain green.
