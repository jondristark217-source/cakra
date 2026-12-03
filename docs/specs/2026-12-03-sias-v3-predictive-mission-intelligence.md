# SIAS v3 — Predictive Mission Intelligence

**Status:** Implemented — awaiting PR review
**Date:** 2026-12-03
**Target:** Cakra Core, standalone HTML/JavaScript application

## Goal

Extend bounded SIAS from historical agent/collaboration learning into a conservative, evidence-backed forecast shown after a mission plan is validated and before delegated execution starts.

## Design

### Prediction inputs

- Agent outcomes recorded by `coreRecordMissionOutcome` from terminal, verified mission/task outcomes.
- Cross-agent handoff metrics already gated at 3 terminal hand-offs across at least 2 distinct project fingerprints.
- Historical delegated-task durations from terminal missions only.
- Existing bounded mission journal (maximum 24 runs) and SIAS evidence thresholds.

Free-form mission text, model-generated explanations, and unverified/pending outcomes are never prediction features. The mission journal is persisted client-side, so forecasts are directional operational signals rather than tamper-proof audit evidence.

### Outputs

1. **Mission risk index (0–100):** Bayesian-smoothed failure signals per role, using `(failures + 1)/(samples + 2)`. Agent risk is eligible only after the configured SIAS `minSamples` (minimum 5). Qualifying handoff signals use the existing 3-sample/2-project gate. The aggregate is descriptive, not a calibrated probability or guarantee.
2. **Risk coverage and confidence:** number of planned tasks backed by eligible agent evidence divided by task count; confidence is reduced when evidence coverage or sample counts are low. If fewer than half of planned tasks have sufficient evidence, SIAS abstains and reports `unknown` / `insufficient_evidence`.
3. **Predictive ETA:** per-role medians from at least 2 terminal delegated-task duration samples. The estimate follows the same bounded two-task delegation waves used by the executor. ETA is withheld unless every task role has duration coverage.
4. **Preventive recommendations:** fixed, allowlisted recommendation codes rendered as static UI copy. The forecast never rewrites tasks or feeds recommendations back as agent instructions.
5. **Forecast calibration:** store at most 40 compact prediction/outcome pairs. Only completed, attention, or failed missions with a recorded forecast are scored; stopped/interrupted missions do not train the predictor. Report mean absolute deviation from terminal outcome (completed=0, attention/failed=100) as a transparent quality signal.

### Integration

- `coreSetDelegationPlan` validates and persists the existing task graph, then attaches an optional SIAS forecast to the mission record.
- `renderCoreOverview` surfaces risk index, coverage, confidence, ETA, task/handoff hotspots, recommendations, and historical calibration in the SIAS dashboard.
- The model is deterministic and local to Cakra Core. No external model/API, new dependency, or new permission is introduced.

## Safety invariants

- `mode` remains hard-pinned to `bounded`; `safetyLocked` remains mandatory.
- Forecasting is read-only with respect to the task graph: task IDs, descriptions, assignments, and dependency edges are unchanged.
- No changes to tool permissions, approvals, human-confirmation gates, execution order, or deployment behavior.
- No prediction-based automatic retry, agent reassignment, task creation, or external action.
- Unknown/insufficient evidence is not converted into a low-risk score.
- History is bounded, typed, and sanitized on import; UI uses DOM text nodes / `textContent`.
- Stopped, interrupted, skipped, pending, or running outcomes are excluded from predictive training and calibration.

## Implementation checklist

- [x] Create feature branch from current `main`.
- [x] Add red tests for risk forecast, abstention, critical-path ETA, outcome calibration, state sanitization, and dashboard wiring.
- [x] Implement bounded forecast model and import sanitizers.
- [x] Capture task start/finish timestamps and derive ETA from at least two terminal samples per role.
- [x] Attach forecast to validated mission plans before delegation execution.
- [x] Add text-safe predictive dashboard and calibration readout.
- [x] Run full repository CI suites; fix all failures without weakening assertions.
- [x] Open a reviewable pull request; merge/deploy remains subject to explicit authorization.

## Acceptance criteria

- The forecast uses only normalized numeric historical evidence.
- Low evidence produces an explicit abstention with unknown risk and no ETA.
- A forecast cannot alter the validated task graph or the SIAS safety invariant.
- ETA equals the critical-path estimate of the executor's actual delegation waves when every role has at least two historical duration samples.
- A terminal forecast is calibrated once; stopped/interrupted missions are ignored.
- All existing regression/security suites remain green.
