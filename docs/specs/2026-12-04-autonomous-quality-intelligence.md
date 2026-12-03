# SIAS v0.0.0.2 — Autonomous Quality Intelligence

## Objective

Turn existing mission and agent outcome records into a bounded, explainable quality signal. This is a read-only quality intelligence layer, not another autonomous executor.

## Evidence model

- Mission evidence comes only from terminal SIAS learning-history records: `completed`, `attention`, and `failed`.
- Keep at most the latest 40 records in the calculation.
- Mission success rate is completed outcomes divided by terminal outcomes.
- Trend comparison requires exactly five recent outcomes and five preceding outcomes. A change of at least 15 percentage points is labeled improving or declining; otherwise it is stable.
- Agent evidence comes from the existing six-role metric records.
- An agent is at risk only after at least three samples and either average quality below 70/100 or observed reliability below 65%.

## Health classification

- `guarded`: bounded mode or the safety lock is unavailable.
- `disabled`: the existing SIAS enabled switch is off.
- `insufficient_evidence`: fewer than three terminal mission outcomes.
- `critical`: at least five outcomes and either success rate below 60% or issue rate at least 40%.
- `attention`: at least four outcomes and success below 80%, a declining trend, or at-risk agent evidence.
- `healthy`: at least five outcomes, success rate at least 80%, no declining trend, and weighted agent quality at least 75 when agent evidence exists.
- `monitoring`: evidence exists but does not meet another classification.

## Recommendation policy

Recommendations are deterministic, text-only, and capped at three. They may ask for tighter implementation checkpoints, stronger regression tests, manual safety review, release-gate review, or better evidence traceability. They never execute these actions.

## Non-goals and invariant boundaries

- No model calls, network requests, extra dependencies, new persistent state, or schema migration.
- No automatic strategy promotion, delegation changes, retries, approvals, permission changes, deployment, or safety-policy edits.
- Existing SIAS v6 evolution, v7 collective learning, v8 deliberation, and bounded runtime rules remain unchanged.
- The quality functions do not mutate the input state.

## Verification targets

- Empty or small samples do not claim health.
- Success and issue rates are computed only from terminal mission records.
- Trend is withheld until both five-mission windows are complete.
- At-risk agent detection respects minimum sample thresholds.
- Disabled and unsafe operating modes pause analysis.
- Recommendation output is deterministic and capped.
- Existing mobile-first Cakra UI remains within the current Self-Improving panel.
