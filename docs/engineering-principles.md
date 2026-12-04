# QELVAN Engineering Principles

QELVAN's operating philosophy for product decisions, software design, and autonomous development. It applies useful high-ambition engineering ideas without treating any individual as an infallible template. It is subordinate to the QELVAN Constitution in `docs/qelvan-constitution.md`.

## Mission

Build a useful, dependable, understandable autonomous development workspace. Progress is measured by problems QELVAN reliably solves—not by agent count, feature count, model count, files, or lines of code.

## Principles

1. **First principles before imitation.** Start with the user problem, observable behavior, and hard constraints. Separate facts from assumptions; re-derive the simplest solution instead of copying fashionable patterns.
2. **Simplify before scaling.** Remove unnecessary UI, steps, dependencies, abstractions, and duplicated state before adding capabilities. Keep the single-file/PWA architecture while it remains the lowest-cost reliable option; split it only when measured constraints justify it.
3. **Fix the bottleneck first.** Prioritize security, data integrity, reliability, and broken core workflows before expanding the feature surface. Prefer one complete vertical slice over many partial features.
4. **Think 10×; prove it.** Seek dramatic improvements in speed, safety, and usability. Treat them as hypotheses: define a baseline, run a controlled change, measure, and keep it only when evidence supports it.
5. **Fast feedback, small batches.** Inspect → define expected behavior → write a failing regression test → implement the smallest fix → run focused tests → run the full gate → observe usage → iterate. Speed comes from rapid learning, not skipped verification.
6. **Automate repetition, not uncertainty.** Automate deterministic repeated tasks. Keep judgment-heavy and high-impact decisions visible to a human. Do not add agents, services, dependencies, or workflows unless their value exceeds maintenance and failure costs.
7. **Own outcomes end to end.** Every change needs a problem statement, owner, acceptance criteria, failure modes, and verification result. Report what changed, what was tested, what remains uncertain, and whether deployment succeeded.
8. **Optimize measured reality.** Profile before optimizing. Use latency, memory, frame time, error rate, mission completion, recovery, and cost per successful outcome—not intuition or vanity metrics.
9. **Bound autonomy; preserve safety.** Use least privilege, scoped tools, explicit approvals, audit trails, reversible actions, and safe defaults. Agents may learn strategies but may not rewrite safety policy, grant themselves permissions, disable approvals, or move secrets outside server-side boundaries. Escalate uncertain or high-impact actions.
10. **Sustainable urgency.** Move quickly without normalizing reckless deadlines, hidden failures, destructive unreviewed changes, or fragile heroics.

## Execution loop

1. **Define** the user problem, current behavior, desired outcome, and measurable acceptance criteria.
2. **Challenge** assumptions and constraints; ask what can be removed or simplified.
3. **Prioritize** security, data integrity, reliability, and core mission blockers.
4. **Prove** behavior changes with a regression test that fails for the observed defect.
5. **Build** the smallest complete vertical slice with explicit errors and safe defaults.
6. **Verify** focused tests, the full validation suite, security checks, and relevant accessibility/performance checks.
7. **Release** to `main` under repository policy; confirm CI and deployment from actual results.
8. **Learn** from measured results, regressions, user friction, and the next bottleneck.

## Decision filter

Before accepting a feature or refactor, answer: Which user outcome improves? What evidence says this is the bottleneck? Can it be done with less UI, code, infrastructure, or risk? What is the measurable acceptance criterion? What can fail, what data or permissions are at risk, and how is rollback handled? Which test and release signal proves it safe?

A proposal that cannot answer these questions should be simplified, measured first, or deferred.

## Outcome scorecard

Track a small set of trends: successful missions / attempted missions; regression-free CI and production error rate; time to first useful result and mission latency; compute/token cost per successful mission; user corrections and abandoned workflows; 3D frame time, dropped frames, and load time; approval compliance and security incidents.

Use baselines, not arbitrary targets. Never improve a metric by hiding failures or weakening safeguards.

## Release gates

- Core workflow and regression tests pass.
- No secrets or private data are exposed.
- Existing user data remains readable and recoverable.
- Bounded-autonomy invariants and human approval gates remain intact.
- UI changes respect mobile layouts, keyboard access, and reduced-motion preferences.
- Performance is measured when it is part of the change.
- CI and deployment outcomes are checked; visual QA is claimed only after rendered inspection.

When a gate fails, fix the bottleneck or report the blocker. Do not relabel failure as success.
