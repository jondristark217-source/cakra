# SIAS v8 — Collective Deliberation & Consensus Intelligence

**Status:** Implemented on `main`  
**Date:** 2026-12-03  
**Target:** Cakra Core, standalone HTML/JavaScript application

## Goal

Extend SIAS v7's evidence-backed collaboration teams with structured multi-agent assessments, disagreement detection, and deterministic, mission-scoped consensus. Consensus remains advisory. It is never proof of correctness, an approval, an authorization, or a release permission.

## Architecture and data flow

1. SIAS uses the existing Builder, Tester, Guardian, and Release worker calls. It does not add a model invocation or external action.
2. A worker may append one optional `<<<SIAS8_ASSESSMENT>>>` JSON block to its existing output when it has terminal evidence to cite.
3. Core captures the raw response transiently before the existing task-result sanitization/truncation. Raw assessment output is not stored in the ordinary task result.
4. Core binds the assessment to the actual submitting task and role in the validated mission graph. Model-supplied role/task identities are ignored.
5. Evidence references must resolve to tasks in the same mission that have a terminal status and a trusted completion timestamp.
6. Core derives the latest terminal assessment for each operational role by task completion time, using validated DAG order as the deterministic tie-breaker.
7. A frozen mission-scoped result is computed when the mission becomes terminal. Imported records are reconstructed from candidates and the current mission DAG; tampered projections fail the SIAS invariant.

## Fixed policy

`state.sias.deliberation` always normalizes to:

| Field | Fixed value |
|---|---:|
| version | 8 |
| enabled by default | true |
| minimum distinct participants | 3 |
| agreement threshold | 75% |
| max final assessments | 4 |
| max raw candidates | 8 |
| max evidence references per assessment | 8 |
| max aggregate concerns | 6 |
| dashboard history | 12 |

Imported values cannot expand bounds or weaken thresholds. The user may explicitly disable deliberation with `enabled: false`; this does not alter any other SIAS policy.

## Assessment contract

The optional block contains:

- `stance`: exactly one of `supports_outcome`, `opposes_outcome`, or `abstain`.
- `summary`: a short, sanitized, bounded description.
- `confidence`: integer metadata from 0–100. It never changes vote weight.
- `evidenceTaskIds`: 1–8 unique task IDs from the same mission, all terminal with completion timestamps.
- `concerns`: up to 6 items per candidate. Each uses an allowlisted code (`safety`, `quality`, `scope`, `dependency`, `evidence_gap`, `delivery`), severity (`low`, `medium`, `high`), and bounded summary.

Core derives `agent`, `taskId`, and completion time from the source task. Duplicate submissions for a task, malformed blocks, unknown IDs, stale/non-terminal evidence, unknown roles, and unsupported values are rejected.

## Decision rules

Final status is deterministic:

- Fewer than 3 distinct role assessments: `insufficient_evidence`.
- Guardian reports a medium/high `safety` concern: `safety_dissent`, taking precedence over majority support. At least one such Guardian concern is retained in the bounded aggregate concern list.
- At least 3 participants and support is at least 75% of all participants: `consensus`.
- Otherwise: `contested`.
- Stopped or interrupted missions: `excluded`.
- Active missions remain `not_started` or `collecting`.

All roles have equal vote weight. Abstentions remain in the denominator. Confidence is descriptive metadata only. Aggregate concerns are capped at six, with Guardian safety dissent prioritized so it cannot be hidden by lower-priority notes.

## Interfaces

- `coreNormalizeSiasDeliberation(raw)`: fixed policy normalization.
- `coreNormalizeSiasDeliberationAssessment(raw, delegation)`: strict assessment and evidence validation.
- `coreSiasDeliberationSnapshot(raw, delegation, runStatus)`: deterministic reconstruction of a mission record.
- `coreSiasDeliberationCapture(state, runId, taskId, rawOutput, terminalStatus)`: bounded extraction from an existing worker response.
- `coreSiasDeliberationEvaluate(candidates, delegation, runStatus)`: role selection and consensus calculation.
- `coreSiasDeliberationRecord(state, runId)`: freezes the terminal result once.
- `coreSiasDeliberationInvariant(state)`: validates policy and every mission-scoped snapshot.
- `coreSiasDeliberationSummary(state, runId)`: dashboard-safe projection.
- `coreSiasDeliberationContext(state, agent, runId)`: advisory, role-aware prompt context.
- `coreSiasDeliberationPrompt(agent, runId)`: constrained assessment contract for existing workers.

## Safety and authority

- Preserve `mode: bounded`, `safetyLocked: true`, existing validated mission DAGs, fixed role allowlists, Builder exclusivity, worker security boundaries, and the two-task concurrency ceiling.
- Deliberation does not create, retry, skip, or reassign work; mutate dependencies; grant permissions; change tools or policies; execute external actions; authorize release; or bypass approvals.
- A consensus is descriptive evidence of agreement, not a claim that the conclusion is correct.
- All agent-provided dashboard text is rendered through safe text APIs.
- Missing, malformed, stale, or manipulated evidence fails closed.

## Acceptance criteria

- [x] Fixed v8 policy limits survive corrupted imports unchanged.
- [x] Only task-bound assessments and same-mission timestamped terminal evidence are accepted.
- [x] One latest assessment per role is selected deterministically.
- [x] Abstention and confidence semantics are correct; consensus is equal-weight and thresholded.
- [x] Guardian safety dissent takes precedence and remains visible within the concern cap.
- [x] Stopped/interrupted runs are excluded; terminal results are frozen and idempotent.
- [x] Imported/tampered snapshots are reconstructed or rejected by the SIAS invariant.
- [x] Existing worker calls are reused; no extra model call is added.
- [x] Dashboard is minimal and uses safe text rendering.
- [x] Full repository validation and Pages deployment succeeded for the implementation.
