# SIAS v0.0.0.3 — Mission Evidence Integrity

## Objective

Make the existing read-only quality snapshot trustworthy when mission history is imported, duplicated, malformed, or stored out of chronological order. Improve evidence integrity without introducing another executor or persistence layer.

## Canonical evidence rules

A record is eligible only when it is an object with a terminal status (`completed`, `attention`, or `failed`), a non-empty string `runId` of at most 100 characters after trimming, and a finite positive numeric `at` timestamp.

Each `runId` contributes once. When duplicates exist, keep the record with the newest timestamp; when timestamps tie, keep the last occurrence. Sort unique records chronologically by timestamp, preserving source order for timestamp ties. Calculate mission rates and five-mission trends from the latest 40 unique records. The persisted runtime recorder keeps its normal 40-record rolling window; normalization preserves up to the latest 200 candidate entries from imported backups so the quality snapshot can report its analysis truncation rather than silently hiding it.

The snapshot exposes `sourceCount`, `validCount`, `duplicateCount`, `invalidCount`, `truncatedCount`, and `analyzedCount` so operators can see how much input was accepted, rejected, or excluded by the analysis cap.

## Advisory behavior

When malformed or duplicate evidence is found, add a deterministic recommendation to audit the history source or backup. Recommendations remain text-only and capped at three. No mission, state, strategy, task graph, permission, approval, model, network, or safety setting is modified.

## Safety and compatibility

- Preserve bounded-mode and safety-lock checks, SIAS disable behavior, mission thresholds, agent scoring, and approval controls.
- The snapshot must not mutate the supplied state.
- No new dependencies, requests, persisted fields, or schema migration.
- Keep the existing minimal Self-Improving panel and render evidence-integrity details with text-only DOM updates.

## Verification targets

- Out-of-order records produce chronological trends.
- Duplicate `runId` values count once, retaining the latest timestamped outcome.
- Missing IDs, invalid timestamps, invalid objects, and non-terminal statuses are excluded.
- Normalization preserves bounded invalid placeholders instead of converting unknown statuses to `attention` or silently dropping malformed entries, so integrity counters can identify rejected evidence.
- The 40-unique-record analysis cap is applied after validation and deduplication.
- Evidence-integrity counters are accurate and deterministic.
- Guarded, disabled, and existing quality behavior remains unchanged.
