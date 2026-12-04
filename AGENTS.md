# QELVAN Development Instructions

## Branch and delivery policy

- Use `main` as the direct integration branch for routine QELVAN development, bug fixes, refactors, tests, and documentation.
- Commit and push changes directly to `main`. Do not create pull requests or route routine work through PR branches.
- Before editing, inspect the current `main` state and work from its latest commit. Keep changes focused and avoid overwriting unrelated work.
- Never delete source branches or commits when closing a pull request unless the repository owner explicitly asks for branch deletion.
- If repository permissions or branch protection prevent a direct push to `main`, stop and report the exact blocker. Do not create a PR as a workaround and do not bypass required protections.

## Engineering operating principles

Follow the [QELVAN Constitution](docs/qelvan-constitution.md) and [QELVAN Engineering Principles](docs/engineering-principles.md) for product and engineering decisions.

- Start with the user outcome and underlying constraint; challenge assumptions before selecting an implementation.
- Remove unnecessary steps, UI, code, dependencies, and abstractions before adding new ones.
- Prefer the smallest end-to-end change that measurably improves a core QELVAN mission.
- For behavior changes and bug fixes, add or update a regression test first; prove the failure before implementing the fix.
- Keep one authoritative source for generated or duplicated code; add consistency checks while duplication remains.
- Measure mission completion, reliability, latency, recovery, accessibility, and cost—not vanity metrics like agent count or lines of code.
- Automate stable repeated work; do not introduce automation that adds more operational complexity than it removes.
- Agents may learn from outcomes but must not weaken safety rules, expand their permissions, expose secrets, or bypass human approval gates.
- Treat performance, privacy, data durability, and human control as release requirements.

## Legacy compatibility

- The repository name `cakra` and legacy identifiers such as `cakra_*` storage keys, backup formats, `CAKRA_*` Worker bindings, and internal message fields remain stable until an explicit, versioned migration is designed and tested. Never rename them as a side effect of visual rebranding.
- Historical release notes and test fixtures may retain the former Cakra name when they describe past versions or validate backward compatibility.

## Verification

- Read the repository workflow and use its actual validation commands; do not assume a package manager or test command.
- Run focused tests for changed behavior, then the relevant full validation suite.
- For UI changes, verify desktop and mobile layouts, keyboard access, and reduced-motion behavior; do not claim visual QA without rendered evidence.
- After pushing, verify GitHub Actions validation and deployment results before reporting completion.
- Do not claim tests or deployments succeeded unless their results were observed.
- Preserve safety controls, secrets handling, approval gates, and existing user data. Never commit API keys, tokens, credentials, or generated secret material.
