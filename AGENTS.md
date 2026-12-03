# Cakra Development Instructions

## Branch and delivery policy

- Use `main` as the direct integration branch for routine Cakra development, bug fixes, refactors, tests, and documentation.
- Commit and push changes directly to `main`. Do not create pull requests or route routine work through PR branches.
- Before editing, inspect the current `main` state and work from its latest commit. Keep changes focused and avoid overwriting unrelated work.
- Never delete source branches or commits when closing a pull request unless the repository owner explicitly asks for branch deletion.
- If repository permissions or branch protection prevent a direct push to `main`, stop and report the exact blocker. Do not create a PR as a workaround and do not bypass required protections.

## Verification

- Read the repository workflow and use its actual validation commands; do not assume a package manager or test command.
- Run focused tests for the changed behavior, then the relevant full validation suite.
- After pushing, verify the GitHub Actions validation result and any deployment workflow before reporting completion.
- Do not claim tests or deployments succeeded unless their results were observed.
- Preserve safety controls, secrets handling, approval gates, and existing user data. Never commit API keys, tokens, credentials, or generated secret material.
