# SIAS v6 — Autonomous Agent Evolution

**Status:** Implementation candidate for `main`
**Date:** 2026-12-03
**Target:** Cakra Core, standalone HTML/JavaScript application

## Goal

Extend SIAS v5 with bounded, evidence-based evolution of each operational agent's work strategy. Cakra may propose and test only fixed, reviewed strategy variants; it may promote a challenger only after balanced terminal-outcome evidence proves a material improvement.

## Strategy model

- Four operational roles evolve independently: Builder, Tester, Guardian, and Release. Architect and Report remain unchanged.
- Each role has a source-defined catalog containing a baseline strategy and three fixed variants. No free-form model-generated strategy text is persisted or executed.
- Strategy guidance is supplemental context in `ckPre`; explicit mission instructions, validated dependency graphs, system instructions, approvals, and safety rules always take precedence.
- Each agent profile stores a champion, optional challenger, strategy lifetime statistics, bounded trial counters, version, and promotion/rejection counts.

## Evidence and evaluation

- A new challenger may be proposed only when the champion has at least five terminal samples.
- Each validated mission snapshots one strategy assignment per participating role. When a challenger exists, the trial allocator balances champion and challenger samples, alternating ties deterministically.
- One mission contributes at most one aggregate score per role. Scores come from the existing verified terminal task outcomes; completed tasks score 100 and failed tasks score 0. Pending, running, skipped, stopped, and interrupted work is excluded.
- The comparison requires at least five champion and five challenger samples. A challenger is promoted only when its mean score is at least 10 points higher. Otherwise testing continues up to ten challenger samples; the challenger is then rejected if it still does not meet the threshold.
- Promotion increments the champion version. Rejection retains the current champion. The next candidate is selected from the fixed catalog in deterministic order.
- Mission outcomes and assignments are recorded once. The evolution history is capped at 40 entries.

## Interfaces

- `coreSiasEvolutionCatalog(agent)` returns the immutable, role-specific strategy catalog.
- `coreNormalizeSiasEvolution(raw, agentMetrics)` sanitizes version 6 global evolution state.
- `coreNormalizeSiasEvolutionAssignments(raw, delegation)` sanitizes one mission's role-to-strategy snapshot against its task graph.
- `coreSiasEvolutionPropose(state, agent, now)` creates an allowlisted challenger only after evidence requirements are met.
- `coreSiasEvolutionAssignments(state, delegation, now)` records one balanced assignment per participating role without modifying tasks.
- `coreSiasEvolutionRecord(state, run, scores, now)` records verified terminal outcomes and applies promotion/rejection rules.
- `coreSiasEvolutionSummary(state)` and `coreSiasEvolutionStrategyContext(state, agent, runId)` provide dashboard-safe and prompt-safe projections.

## Persistence and safety

- Evolution state is stored under `state.sias.evolution`; mission assignments are stored on their mission run.
- Fixed version, thresholds, strategy IDs, counters, scores, and histories are normalized on import. Unknown strategies and unscoped task IDs are discarded.
- `coreSiasSafetyInvariant` validates the evolution ledger and every mission assignment.
- `mode: bounded`, `safetyLocked: true`, task IDs/text, role assignments, dependency edges, tool permissions, approval requirements, worker boundaries, Builder exclusivity, and the two-task concurrency ceiling remain unchanged.
- Evolution does not retry work, create tasks, reassign agents, change safety policy, grant permissions, execute external actions, or bypass approval gates.

## Acceptance criteria

- Default state has a valid v6 ledger and passes the existing SIAS safety invariant.
- Agents with fewer than five champion samples cannot spawn challengers.
- Only fixed, role-specific strategy IDs survive import.
- Mission assignments are task-scoped and do not change the validated plan.
- Champion/challenger trials are balanced and deterministic.
- Promotion requires at least five samples for each arm and a 10-point mean-score improvement.
- A candidate without the required improvement is rejected by ten challenger samples.
- Stopped/interrupted missions do not add evolution evidence, and terminal records cannot be replayed.
- Invalid evolution or mission snapshots fail closed.
- Prompt and dashboard projections use source-defined strategy text and safe DOM text APIs.
- The full repository validation workflow passes.