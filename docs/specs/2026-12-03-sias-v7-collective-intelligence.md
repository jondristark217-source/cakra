# SIAS v7 — Collective Intelligence & Emergent Agent Collaboration

**Status:** Implementation candidate for `main`  
**Date:** 2026-12-03  
**Target:** Cakra Core, standalone HTML/JavaScript application

## Goal

Turn existing mission dependency graphs and verified cross-agent hand-off evidence into bounded, reusable team context. Collaboration is derived from the work already approved by Core; SIAS does not invent new tasks or modify authority.

## Collective team formation

- Build deterministic collaboration cells from connected components in the validated delegation dependency graph.
- Include only allowlisted operational roles: Builder, Tester, Guardian, and Release.
- A cell must contain at least two roles and at least one cross-agent dependency edge.
- Preserve task IDs, role assignments, dependency edges, and execution order exactly as validated.
- Freeze each cell on its mission run and recompute it during state normalization. Imported cell snapshots are never trusted.
- Limit each mission to the existing maximum of eight tasks and eight bounded cells.

## Evidence-backed collective patterns

- Reuse existing verified hand-off metrics; do not duplicate or synthesize additional evidence.
- A pattern is eligible only after at least three terminal hand-offs across at least two distinct project fingerprints, with at least 70% successful hand-offs.
- Rank eligible patterns deterministically by success rate, sample count, and pair key; expose at most twelve.
- Share only patterns relevant to the current agent, with their measured evidence counts and confidence.
- Stopped, interrupted, pending, running, and skipped tasks do not become successful hand-off evidence.

## Interfaces

- `coreNormalizeSiasCollective(raw)`: returns fixed v7 policy limits, ignoring imported threshold overrides.
- `coreSiasCollectiveTeams(delegation)`: detects multi-role teams using only cross-agent edges in a valid task DAG.
- `coreSiasCollectivePatterns(state)`: projects existing collaboration metrics into qualified patterns.
- `coreSiasCollectiveInvariant(state)`: validates fixed policy and exact mission-scoped team snapshots.
- `coreSiasCollectiveSummary(state)`: returns a dashboard-safe summary.
- `coreSiasCollectiveContext(state, agent, runId)`: produces bounded, role-relevant, advisory prompt context.

## Safety and authority

- Keep `mode: bounded` and `safetyLocked: true`.
- No task creation, task reassignment, dependency mutation, retries, permission grants, tool changes, policy mutation, external actions, or approval bypass.
- Team formation is descriptive coordination, not a new scheduler or execution primitive.
- Prompt context is supplemental; system instructions, explicit user requirements, validated plans, approvals, and safety controls remain higher priority.
- Imported team snapshots are reconstructed from task graphs; unknown roles, malformed IDs, invalid dependencies, and disconnected or single-role tasks cannot create a team.
- Dashboard content is rendered with `textContent`.

## Acceptance criteria

- [x] Fixed policy normalizes to v7 / 3 samples / 2 projects / 70% / 12 patterns.
- [x] Teams form only from cross-agent dependency-connected components.
- [x] Only multi-project, high-quality collaboration patterns are shared.
- [x] Team snapshots are mission-scoped and validated against the exact DAG.
- [x] Prompt context is role-relevant and explicitly non-authoritative.
- [x] Dashboard uses safe DOM text APIs.
- [ ] Full repository validation workflow passes on the implementation commit.
