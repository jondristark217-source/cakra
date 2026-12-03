# SIAS v7 Implementation Plan

**Goal:** Add bounded collective intelligence and emergent collaboration to Cakra without expanding agent authority.  
**Integration:** Directly on `main`; no pull request.  
**Stack:** Standalone HTML/JavaScript, Node.js built-in test runner, GitHub Actions.

## Implementation

- [x] Add failing tests for policy normalization, team detection, evidence qualification, snapshot integrity, prompt integration, and dashboard wiring.
- [x] Confirm RED in the push-triggered validation workflow.
- [x] Add fixed v7 collective policy limits and strict validation.
- [x] Derive deterministic collaboration cells from the validated dependency graph.
- [x] Freeze team snapshots per mission and reconstruct them during import.
- [x] Reuse existing terminal hand-off metrics to derive cross-project collaboration patterns.
- [x] Add role-relevant collective context to agent prompts.
- [x] Add a text-safe collective intelligence dashboard panel.
- [x] Verify GREEN through focused and full GitHub Actions validation.
- [x] Verify Pages deployment for the implementation commit.

## Verification

The repository validation workflow runs:

- `node --test tests/cakra-core.test.mjs`
- UI motion, minimal interface, monochrome theme, office campus, NVIDIA worker, and OpenAI worker test suites.
- Inline script syntax checks, worker parity, legacy-provider scan, credential scan, and layout checks.

## Safety invariants

- Preserve bounded mode, safety lock, fixed role allowlists, Builder exclusivity, and the two-task maximum concurrency ceiling.
- Never mutate the validated task graph or assign additional tasks.
- Use only verified, terminal, cross-project hand-off evidence.
- Treat collective context as descriptive guidance, never as authority or permission.
- Fail closed if a team snapshot no longer matches its mission graph.
