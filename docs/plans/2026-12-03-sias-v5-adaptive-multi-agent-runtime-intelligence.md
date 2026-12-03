# SIAS v5 — Implementation plan and verification

## Deliverables

1. **Runtime policy** — add pure functions for evidence evaluation, deterministic task selection, snapshot normalization, and dashboard summary. Focused tests cover insufficient data, qualified parallelism, weak agents, duplicate roles, and Builder exclusivity.
2. **Orchestration integration** — make SIAS v4 dispatch consume the runtime policy after dependency propagation. Record each decision in a bounded mission-scoped journal; preserve the existing eight-dispatch ceiling and terminal failure behavior.
3. **State and UI integration** — sanitize runtime snapshots during import, validate them in `coreSiasSafetyInvariant`, terminalize them when missions end, and display safe runtime telemetry in the existing Core dashboard.
4. **Verification** — run the focused Core suite, full CI validation, inline JavaScript syntax checks, worker-template parity, security scans, and the GitHub Pages deployment workflow.

## Interfaces

- `coreSiasRuntimePolicy(state, readyTasks, now)` returns `mode`, `parallelism`, `maxParallel`, selected `taskIds`, evidence coverage/confidence, and a fixed `reasonCode`.
- `coreNormalizeSiasRuntime(raw, delegation, runStatus)` returns a sanitized v5 snapshot or `null`.
- `coreSiasRuntimeSummary(state, runId)` returns a dashboard-safe runtime summary.
- The persisted snapshot is mission-scoped under `run.runtimeIntelligence`; no external service or new permission is required.

## Verification commands

- Focused: `node --test tests/cakra-core.test.mjs`
- Full suite: all Node test commands listed in `.github/workflows/validate-cakra.yml`
- Static/security validation: workflow Claude removal, credential scan, inline JavaScript syntax, and OpenAI Worker source parity checks
- Delivery verification: inspect push-triggered Validate Cakra and Deploy Cakra Pages results for the final commit

## Safety review

The policy reduces concurrency under uncertainty and cannot exceed the existing v4 limit. It only schedules ready tasks using their already validated agent assignments. Approval requirements and external execution behavior are unchanged.
